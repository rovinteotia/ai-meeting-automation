import "server-only";

import { getRecentTranscriptInsights } from "@/features/meetings/server/transcript-insight-store";
import { getWeeklyInsightKey } from "@/features/meetings/server/weekly-transcript-aggregation";
import { processAndPublishWeek } from "@/features/meetings/server/week-sync-pipeline";
import type { WeekPipelineResult } from "@/features/meetings/types";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";
import { logErrorTrace } from "@/shared/observability/error-trace";
import type { SyncJobClaim, WeekSegmentShape } from "@/features/meetings/types";
import { completeSyncJob, failSyncJob } from "@/features/meetings/server/sync-queue";
import { parseAnchorDate } from "@/features/meetings/lib/weekly-sync-range";

export async function processQueueJob(
  accessToken: string,
  job: SyncJobClaim,
  signal?: AbortSignal
): Promise<WeekPipelineResult> {
  const { user_email, series_key, section_name, month_label, week_number, page_title, segment_start_date, segment_end_date, meetings } = job;

  const segment: WeekSegmentShape = {
    monthLabel: month_label,
    weekNumber: week_number,
    startDate: new Date(segment_start_date),
    endDate: new Date(segment_end_date),
    pageTitle: page_title,
  };

  const anchorDate = parseAnchorDate(process.env.WEEKLY_TRANSCRIPT_SYNC_ANCHOR_DATE);
  const recentInsights = await getRecentTranscriptInsights(user_email, anchorDate);
  const insightByKey = new Map(
    recentInsights.map((record) => [
      getWeeklyInsightKey(record.joinUrl, record.startTime, record.endTime),
      record,
    ])
  );

  logWeeklySyncEvent("Queue job processing started", {
    jobId: job.id,
    seriesKey: series_key,
    pageTitle: page_title,
    meetingCount: meetings.length,
  });

  try {
    const result = await processAndPublishWeek({
      accessToken,
      userEmail: user_email,
      seriesKey: series_key,
      sectionName: section_name,
      segment,
      meetings,
      insightByKey,
      signal,
    });

    await completeSyncJob(job.id);

    logWeeklySyncEvent("Queue job completed", {
      jobId: job.id,
      seriesKey: series_key,
      pageTitle: page_title,
      status: result.status,
    });

    return result;
  } catch (error: unknown) {
    let reason = "Unknown error";
    if (error instanceof Error) {
      reason = error.message;
    } else if (typeof error === "string") {
      reason = error;
    } else if (error && typeof error === "object") {
      try {
        reason = JSON.stringify(error);
      } catch {
        reason = String(error);
      }
    } else {
      reason = String(error);
    }
    
    await failSyncJob(job.id, reason);

    logErrorTrace("Queue job failed", error, {
      jobId: String(job.id),
      seriesKey: series_key,
      pageTitle: page_title,
    });

    return {
      pageTitle: page_title,
      monthLabel: month_label,
      sectionName: section_name,
      seriesKey: series_key,
      status: "skipped" as const,
      meetingCount: meetings.length,
      summaryCount: 0,
    };
  }
}
