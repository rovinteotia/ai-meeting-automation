import "server-only";

import connectToDatabase from "@/lib/mongodb/mongoose";
import SyncJobModel from "@/server/models/SyncJob";
import { getISTDate } from "@/lib/timezone";
import type { SeriesWeekWorkItem } from "@/features/meetings/lib/meeting-series-grouping";
import type { OutlookEvent, SyncJobClaim } from "@/features/meetings/types";

const MAX_BATCH_SIZE = 1;

/**
 * Enqueues work items as pending sync jobs.
 * The access token from the triggering session travels with each job so the
 * background processor does not need to look up tokens via a Supabase account
 * query (which no longer exists after the MongoDB migration).
 */
export async function enqueueSyncJobs(
  workItems: SeriesWeekWorkItem[],
  userEmail: string,
  accessToken: string
): Promise<number> {
  await connectToDatabase();

  const existingKeys = await findExistingActive(userEmail, workItems);
  const newItems = workItems.filter((item) => {
    const key = `${userEmail}:${item.seriesKey}:${item.segment.pageTitle}`;
    return !existingKeys.has(key);
  });

  if (newItems.length === 0) return 0;

  const docs = newItems.map((item) => ({
    user_email: userEmail,
    series_key: item.seriesKey,
    section_name: item.sectionName,
    month_label: item.segment.monthLabel,
    week_number: item.segment.weekNumber,
    page_title: item.segment.pageTitle,
    segment_start_date: item.segment.startDate.toISOString(),
    segment_end_date: item.segment.endDate.toISOString(),
    meeting_data: item.meetings,
    access_token: accessToken,
    status: "pending" as const,
  }));

  try {
    // ordered:false so a duplicate-key on one doc doesn't abort the whole batch
    await SyncJobModel.insertMany(docs, { ordered: false });
  } catch (error: unknown) {
    // 11000 = duplicate key — an active job already exists; silently ignore
    const errObj = error as unknown as { writeErrors?: Array<{ code: number }> };
    const isDupOnly = (errObj.writeErrors ?? []).every((e) => e.code === 11000);
    if (!isDupOnly) {
      const msg = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to enqueue sync jobs: ${msg}`);
    }
  }

  return docs.length;
}

async function findExistingActive(
  userEmail: string,
  workItems: SeriesWeekWorkItem[]
): Promise<Set<string>> {
  const pageTitles = workItems.map((item) => item.segment.pageTitle);
  const seriesKeys = [...new Set(workItems.map((item) => item.seriesKey))];

  const rows = await SyncJobModel.find({
    user_email: userEmail,
    series_key: { $in: seriesKeys },
    page_title: { $in: pageTitles },
    status: { $in: ["pending", "processing"] },
  })
    .select("series_key page_title")
    .lean();

  return new Set(
    rows.map((row) => `${userEmail}:${row.series_key}:${row.page_title}`)
  );
}

/**
 * Atomically claims up to `batchSize` pending jobs by updating their status
 * to "processing". Uses sequential findOneAndUpdate to avoid race conditions.
 */
export async function claimNextPendingJobs(
  batchSize: number = MAX_BATCH_SIZE
): Promise<SyncJobClaim[]> {
  await connectToDatabase();
  const limit = Math.min(batchSize, MAX_BATCH_SIZE);
  const claims: SyncJobClaim[] = [];

  for (let i = 0; i < limit; i++) {
    const doc = await SyncJobModel.findOneAndUpdate(
      { status: "pending" },
      { $set: { status: "processing", started_at: getISTDate(), updated_at: getISTDate() } },
      { returnDocument: "after", sort: { created_at: 1 } }
    ).lean();

    if (!doc) break;

    claims.push({
      id: String(doc._id),
      user_email: doc.user_email,
      series_key: doc.series_key,
      section_name: doc.section_name,
      month_label: doc.month_label,
      week_number: doc.week_number,
      page_title: doc.page_title,
      segment_start_date: doc.segment_start_date,
      segment_end_date: doc.segment_end_date,
      access_token: doc.access_token ?? "",
      meetings: parseMeetings(doc.meeting_data),
    });
  }

  return claims;
}

function parseMeetings(raw: unknown): OutlookEvent[] {
  let parsed = raw;
  while (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }
  return Array.isArray(parsed) ? (parsed as OutlookEvent[]) : [];
}

export async function completeSyncJob(id: unknown): Promise<void> {
  await connectToDatabase();
  await SyncJobModel.findByIdAndUpdate(id, {
    $set: { status: "completed", completed_at: getISTDate(), updated_at: getISTDate() },
  });
}

export async function failSyncJob(id: unknown, errorMessage: string): Promise<void> {
  await connectToDatabase();
  await SyncJobModel.findByIdAndUpdate(id, {
    $set: {
      status: "failed",
      error_message: errorMessage,
      completed_at: getISTDate(),
      updated_at: getISTDate(),
    },
  });
}

/**
 * Attempts to retry a timed-out job. If it has hit the retry limit, it fully fails it.
 * @returns true if the job was successfully re-queued, false if it failed permanently.
 */
export async function retrySyncJob(id: unknown, errorMessage: string, maxRetries = 5): Promise<boolean> {
  await connectToDatabase();
  const doc = await SyncJobModel.findById(id).lean();
  
  if (!doc) return false;
  
  const currentRetries = (doc.retry_count as number) || 0;
  const currentTimeouts = (doc.timeout_count as number) || 0;
  const isTimeout = errorMessage.toLowerCase().includes("timeout");
  const nextTimeouts = isTimeout ? currentTimeouts + 1 : currentTimeouts;
  
  if (nextTimeouts >= 3) {
    await failSyncJob(id, `${errorMessage} (Circuit breaker triggered: 3 consecutive timeouts)`);
    return false;
  }
  
  if (currentRetries >= maxRetries) {
    await failSyncJob(id, `${errorMessage} (Max retries of ${maxRetries} exceeded)`);
    return false;
  }
  
  await SyncJobModel.findByIdAndUpdate(id, {
    $set: { status: "pending", updated_at: getISTDate() },
    $inc: {
      retry_count: 1,
      timeout_count: isTimeout ? 1 : 0
    }
  });
  
  return true;
}
