import "server-only";

import { isTranscriptEligibleMeeting } from "@/features/meetings/lib/meeting-transcript-eligibility";
import { buildSeriesWeekWorkItems } from "@/features/meetings/lib/meeting-series-grouping";
import {
  getCompletedBusinessWeekSegments,
  parseAnchorDate,
} from "@/features/meetings/lib/weekly-sync-range";
import { clearOneNoteRuntimeCache } from "@/features/onenote/server/onenote-runtime-cache";
import { getRecentTranscriptInsights } from "@/features/meetings/server/transcript-insight-store";
import { getWeeklyInsightKey } from "@/features/meetings/server/weekly-transcript-aggregation";
import {
  INTER_WEEK_DELAY_CACHED_MS,
  INTER_WEEK_DELAY_MS,
  processAndPublishWeek,
  sleep,
  type WeekPipelineResult,
} from "@/features/meetings/server/week-sync-pipeline";
import {
  countRawSeriesSegmentMeetings,
  loadCalendarMeetings,
  logCalendarEventDiagnostics,
} from "@/features/meetings/server/weekly-sync-diagnostics";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";
import { logErrorTrace } from "@/shared/observability/error-trace";
import type { SyncJobClaim } from "@/features/meetings/server/sync-queue";
import { completeSyncJob, failSyncJob } from "@/features/meetings/server/sync-queue";

type WeeklySyncResult = {
  success: boolean;
  message: string;
  weekLabel: string;
  segments: WeekPipelineResult[];
};

type SegmentFailure = {
  seriesKey: string;
  pageTitle: string;
  error: string;
};

export async function syncWeeklyTranscriptsToOneNote(
  accessToken: string,
  userEmail: string
): Promise<WeeklySyncResult> {
  clearOneNoteRuntimeCache();

  const anchorDate = parseAnchorDate(process.env.WEEKLY_TRANSCRIPT_SYNC_ANCHOR_DATE);
  const segments = getCompletedBusinessWeekSegments(anchorDate, new Date());
  const lastSegment = segments.at(-1);

  if (!lastSegment) {
    return {
      success: true,
      message: "Weekly sync skipped because no completed business-week segments were due",
      weekLabel: "",
      segments: [],
    };
  }

  const recentInsights = await getRecentTranscriptInsights(userEmail, anchorDate);
  const insightByKey = new Map(
    recentInsights.map((record) => [
      getWeeklyInsightKey(record.joinUrl, record.startTime, record.endTime),
      record,
    ])
  );
  const allMeetings = await loadCalendarMeetings(
    accessToken,
    anchorDate,
    lastSegment.endDate
  );



  logCalendarEventDiagnostics(allMeetings);
  const transcriptMeetings = allMeetings.filter(isTranscriptEligibleMeeting);
  if (process.env.NODE_ENV === "development") {
    const { logTranscriptResourceDiagnostics } = await import(
      "@/features/meetings/server/weekly-transcript-diagnostics"
    );
    await logTranscriptResourceDiagnostics(accessToken, transcriptMeetings);
  }
  const workItems = buildSeriesWeekWorkItems(transcriptMeetings, segments);
  const results: WeekPipelineResult[] = [];
  const failures: SegmentFailure[] = [];

  logWeeklySyncEvent("Weekly calendar range loaded", {
    anchorDate: anchorDate.toISOString(),
    rangeEndDate: lastSegment.endDate.toISOString(),
    rawCalendarEventCount: allMeetings.length,
    transcriptEligibleEventCount: transcriptMeetings.length,
  });

  for (let i = 0; i < workItems.length; i++) {
    const workItem = workItems[i];
    logWeeklySyncEvent("Weekly series segment selected", {
      seriesKey: workItem.seriesKey,
      sectionName: workItem.sectionName,
      pageTitle: workItem.segment.pageTitle,
      segmentStartDate: workItem.segment.startDate.toISOString(),
      segmentEndDate: workItem.segment.endDate.toISOString(),
      rawCalendarEventCount: countRawSeriesSegmentMeetings(
        allMeetings,
        workItem.seriesKey,
        workItem.segment.startDate,
        workItem.segment.endDate
      ),
      transcriptEligibleEventCount: workItem.meetings.length,
    });
    let result: WeekPipelineResult | null = null;

    try {
      result = await processAndPublishWeek({
        accessToken,
        userEmail,
        seriesKey: workItem.seriesKey,
        sectionName: workItem.sectionName,
        segment: workItem.segment,
        meetings: workItem.meetings,
        insightByKey,
      });
      results.push(result);
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : "Unknown error";
      failures.push({
        seriesKey: workItem.seriesKey,
        pageTitle: workItem.segment.pageTitle,
        error: reason,
      });
      logWeeklySyncEvent("Weekly series segment failed", {
        seriesKey: workItem.seriesKey,
        sectionName: workItem.sectionName,
        pageTitle: workItem.segment.pageTitle,
        error: reason,
      });
    }

    if (i < workItems.length - 1) {
      await sleep(
        result?.status === "skipped"
          ? INTER_WEEK_DELAY_CACHED_MS
          : INTER_WEEK_DELAY_MS
      );
    }
  }

  const weekLabel = segments.map((segment) => segment.pageTitle).join(", ");
  logWeeklySyncEvent("Weekly sync completed", {
    total: workItems.length,
    succeeded: results.filter((result) => result.status === "created").length,
    skipped: results.filter((result) => result.status !== "created").length,
    failed: failures.length,
    failedReasons: failures.length > 0 ? failures : undefined,
  });

  return {
    success: failures.length === 0,
    message:
      failures.length === 0
        ? `Weekly sync completed for ${weekLabel}`
        : `Weekly sync completed with ${failures.length} failure(s) for ${weekLabel}`,
    weekLabel,
    segments: results,
  };
}

type WeekSegmentShape = {
  monthLabel: string;
  weekNumber: number;
  startDate: Date;
  endDate: Date;
  pageTitle: string;
};

export async function processQueueJob(
  accessToken: string,
  job: SyncJobClaim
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
    const reason = error instanceof Error ? error.message : "Unknown error";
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
