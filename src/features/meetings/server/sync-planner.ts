import "server-only";

import { isTranscriptEligibleMeeting } from "@/features/meetings/lib/meeting-transcript-eligibility";
import { buildSeriesWeekWorkItems, type SeriesWeekWorkItem } from "@/features/meetings/lib/meeting-series-grouping";
import {
  getCompletedBusinessWeekSegments,
  parseAnchorDate,
} from "@/features/meetings/lib/weekly-sync-range";
import { clearOneNoteRuntimeCache } from "@/features/onenote/server/onenote-runtime-cache";
import { getRecentTranscriptInsights } from "@/features/meetings/server/transcript-insight-store";
import { getWeeklyInsightKey } from "@/features/meetings/server/weekly-transcript-aggregation";
import {
  loadCalendarMeetings,
  logCalendarEventDiagnostics,
} from "@/features/meetings/server/weekly-sync-diagnostics";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";

export type SyncPlan = {
  workItems: SeriesWeekWorkItem[];
  segmentsLabel: string;
};

export async function planWeeklySyncWorkItems(
  accessToken: string,
  userEmail: string
): Promise<SyncPlan> {
  clearOneNoteRuntimeCache();

  const anchorDate = parseAnchorDate(process.env.WEEKLY_TRANSCRIPT_SYNC_ANCHOR_DATE);
  const segments = getCompletedBusinessWeekSegments(anchorDate, new Date());
  const lastSegment = segments.at(-1);

  if (!lastSegment) {
    return { workItems: [], segmentsLabel: "" };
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

  const rawWorkItems = buildSeriesWeekWorkItems(transcriptMeetings, segments);

  const workItems: SeriesWeekWorkItem[] = [];
  
  // Idempotency check:
  // // Old OneNote-based check (if any existed here) would have queried graph API for page existence
  // // We now use the DB as the source of truth for idempotency.
  const { getWeeklyTranscriptSummaryByKey } = await import("@/features/meetings/server/weekly-transcript-store");
  for (const item of rawWorkItems) {
    const existing = await getWeeklyTranscriptSummaryByKey(userEmail, item.seriesKey, item.segment.pageTitle);
    if (existing?.status === "published") {
      continue; // Skip, already published
    }
    workItems.push(item);
  }

  logWeeklySyncEvent("Weekly sync plan created", {
    anchorDate: anchorDate.toISOString(),
    rangeEndDate: lastSegment.endDate.toISOString(),
    rawCalendarEventCount: allMeetings.length,
    transcriptEligibleEventCount: transcriptMeetings.length,
    workItemCount: workItems.length,
    segmentCount: segments.length,
  });

  const segmentsLabel = workItems.map((item) => item.segment.pageTitle).join(", ");

  return { workItems, segmentsLabel };
}
