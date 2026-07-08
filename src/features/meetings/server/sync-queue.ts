import "server-only";

import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import type { SeriesWeekWorkItem } from "@/features/meetings/lib/meeting-series-grouping";
import type { OutlookEvent } from "@/features/meetings/types";

export type SyncJobStatus = "pending" | "processing" | "completed" | "failed";

export type SyncJobRow = {
  id: number;
  user_email: string;
  series_key: string;
  section_name: string;
  month_label: string;
  week_number: number;
  page_title: string;
  segment_start_date: string;
  segment_end_date: string;
  meeting_data: unknown;
  status: SyncJobStatus;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  completed_at: string | null;
};

export type SyncStatusSummary = {
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  total: number;
};

export type SyncJobClaim = {
  id: number;
  user_email: string;
  series_key: string;
  section_name: string;
  month_label: string;
  week_number: number;
  page_title: string;
  segment_start_date: string;
  segment_end_date: string;
  meetings: OutlookEvent[];
};

const MAX_BATCH_SIZE = 2;

/**
 * Enqueues work items as pending sync jobs.
 *
 * --- Fix 3: Duplicate job prevention ---
 * Before inserting, checks which (user_email, series_key, page_title)
 * combos already have active (pending/processing) rows and skips those.
 * This prevents double-enqueue from rapid button clicks or button+cron overlap.
 * The db-level partial unique index idx_sync_jobs_unique_active enforces this
 * at the database level as a safety net.
 */
export async function enqueueSyncJobs(
  workItems: SeriesWeekWorkItem[],
  userEmail: string
): Promise<number> {
  const supabase = getSupabaseAdmin();

  const existingActive = await findExistingActive(userEmail, workItems);
  const existingKey = new Set(existingActive);

  const newRows = workItems.filter((item) => {
    const key = `${userEmail}:${item.seriesKey}:${item.segment.pageTitle}`;
    return !existingKey.has(key);
  });

  if (newRows.length === 0) {
    return 0;
  }

  const rows = newRows.map((item) => ({
    user_email: userEmail,
    series_key: item.seriesKey,
    section_name: item.sectionName,
    month_label: item.segment.monthLabel,
    week_number: item.segment.weekNumber,
    page_title: item.segment.pageTitle,
    segment_start_date: item.segment.startDate.toISOString(),
    segment_end_date: item.segment.endDate.toISOString(),
    meeting_data: JSON.stringify(item.meetings),
  }));

  const { error } = await supabase.from("sync_jobs").insert(rows);

  if (error) {
    throw new Error(`Failed to enqueue sync jobs: ${error.message}`);
  }

  return rows.length;
}

type ExistingActiveKey = string;

async function findExistingActive(
  userEmail: string,
  workItems: SeriesWeekWorkItem[]
): Promise<ExistingActiveKey[]> {
  const supabase = getSupabaseAdmin();
  const pageTitles = workItems.map((item) => item.segment.pageTitle);
  const seriesKeys = [...new Set(workItems.map((item) => item.seriesKey))];

  const { data, error } = await supabase
    .from("sync_jobs")
    .select("series_key, page_title")
    .eq("user_email", userEmail)
    .in("series_key", seriesKeys)
    .in("page_title", pageTitles)
    .in("status", ["pending", "processing"]);

  if (error) {
    return [];
  }

  return (data ?? []).map(
    (row: { series_key: string; page_title: string }) =>
      `${userEmail}:${row.series_key}:${row.page_title}`
  );
}

/**
 * Claims pending jobs atomically using the claim_pending_sync_jobs RPC.
 *
 * --- Fix 2: Atomic claim with FOR UPDATE SKIP LOCKED ---
 * The RPC uses a CTE with SELECT ... FOR UPDATE OF sj SKIP LOCKED so that
 * two concurrent /api/sync/process invocations each claim disjoint batches
 * without blocking or double-claiming the same row. This replaces the old
 * approach of UPDATE+WHERE+ORDER+LIMIT which PostgREST translates to a
 * subquery — safe but not race-safe under concurrent writes.
 */
export async function claimNextPendingJobs(
  batchSize: number = MAX_BATCH_SIZE
): Promise<SyncJobClaim[]> {
  const supabase = getSupabaseAdmin();
  const limit = Math.min(batchSize, MAX_BATCH_SIZE);

  const { data, error } = await supabase.rpc("claim_pending_sync_jobs", {
    batch_size: limit,
  });

  if (error) {
    throw new Error(`Failed to claim sync jobs: ${error.message}`);
  }

  const rows = parseRpcResult(data);
  return rows.map((row: SyncJobRow) => ({
    id: row.id,
    user_email: row.user_email,
    series_key: row.series_key,
    section_name: row.section_name,
    month_label: row.month_label,
    week_number: row.week_number,
    page_title: row.page_title,
    segment_start_date: row.segment_start_date,
    segment_end_date: row.segment_end_date,
    meetings: parseMeetings(row.meeting_data),
  }));
}

function parseRpcResult(data: unknown): SyncJobRow[] {
  if (data === null || data === undefined) {
    return [];
  }
  if (Array.isArray(data)) {
    return data as SyncJobRow[];
  }
  if (typeof data === "string") {
    try {
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? (parsed as SyncJobRow[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseMeetings(raw: unknown): OutlookEvent[] {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as OutlookEvent[];
    } catch {
      return [];
    }
  }
  if (Array.isArray(raw)) {
    return raw as OutlookEvent[];
  }
  return [];
}

export async function completeSyncJob(id: number): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("sync_jobs")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    throw new Error(`Failed to complete sync job ${id}: ${error.message}`);
  }
}

export async function failSyncJob(id: number, errorMessage: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("sync_jobs")
    .update({
      status: "failed",
      error_message: errorMessage,
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    throw new Error(`Failed to fail sync job ${id}: ${error.message}`);
  }
}

export async function getSyncStatus(userEmail: string): Promise<SyncStatusSummary> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("sync_jobs")
    .select("status")
    .eq("user_email", userEmail);

  if (error) {
    throw new Error(`Failed to get sync status: ${error.message}`);
  }

  const jobs = data as Pick<SyncJobRow, "status">[];
  const pending = jobs.filter((j) => j.status === "pending").length;
  const processing = jobs.filter((j) => j.status === "processing").length;
  const completed = jobs.filter((j) => j.status === "completed").length;
  const failed = jobs.filter((j) => j.status === "failed").length;

  return { pending, processing, completed, failed, total: jobs.length };
}

export async function getPendingJobCount(): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { count, error } = await supabase
    .from("sync_jobs")
    .select("id", { count: "exact", head: true })
    .in("status", ["pending", "processing"]);

  if (error) {
    throw new Error(`Failed to count pending jobs: ${error.message}`);
  }

  return count ?? 0;
}

export async function getRecentFailedJobs(
  userEmail: string,
  limit: number = 5
): Promise<Array<{ pageTitle: string; errorMessage: string }>> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("sync_jobs")
    .select("page_title, error_message")
    .eq("user_email", userEmail)
    .eq("status", "failed")
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error) {
    return [];
  }

  return (data ?? []).map(
    (row: { page_title: string; error_message: string | null }) => ({
      pageTitle: row.page_title,
      errorMessage: row.error_message ?? "Unknown error",
    })
  );
}

/**
 * --- Fix 4: Stale-job watchdog ---
 * Returns the count of jobs stuck in 'processing' for longer than the
 * threshold. These are jobs from a broken self-chain that never completed.
 */
export async function countStaleSyncJobs(
  staleThresholdMinutes: number = 30
): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("count_stale_sync_jobs", {
    stale_threshold_minutes: staleThresholdMinutes,
  });

  if (error) {
    return 0;
  }

  return Number(data ?? 0);
}

/**
 * Resets stale 'processing' jobs back to 'pending' so they can be re-claimed.
 * Returns the number of jobs reset.
 */
export async function resetStaleSyncJobs(
  staleThresholdMinutes: number = 30
): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("reset_stale_sync_jobs", {
    stale_threshold_minutes: staleThresholdMinutes,
  });

  if (error) {
    return 0;
  }

  return Number(data ?? 0);
}
