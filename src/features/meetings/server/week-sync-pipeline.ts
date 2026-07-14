import "server-only";

import { logErrorTrace } from "@/shared/observability/error-trace";
import { getErrorStatus } from "@/features/meetings/server/llm-call-utils";
import { getWeeklyMeetingSummarySources } from "@/features/meetings/server/weekly-meeting-summaries";
import { generateWeeklyRollupInsight } from "@/features/meetings/server/weekly-transcript-aggregation";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";
import type { WeekPipelineInput, WeekPipelineResult } from "@/features/meetings/types";
import { sleep, formatDateKey } from "@/features/meetings/lib/weekly-sync-utils";
import { pageNeedsRegeneration } from "@/features/meetings/server/week-sync-pipeline-idempotency";

const INTER_WEEK_DELAY_MS = 15_000;
const INTER_WEEK_DELAY_CACHED_MS = 500;

export async function processAndPublishWeek(
  input: WeekPipelineInput
): Promise<WeekPipelineResult> {
  const { accessToken, userEmail, sectionName, seriesKey, segment, meetings, insightByKey, signal } = input;

  const pageState = await pageNeedsRegeneration(input);

  if (!pageState.needsRegeneration) {
    return {
      pageTitle: segment.pageTitle,
      monthLabel: segment.monthLabel,
      sectionName,
      seriesKey,
      status: "skipped",
      meetingCount: meetings.length,
      summaryCount: 0,
    };
  }

  const isPlaceholder = meetings.length === 0;

  if (isPlaceholder) {
    logWeeklySyncEvent("Weekly transcript segment skipped because no meetings matched", {
      monthLabel: segment.monthLabel,
      sectionName,
      seriesKey,
      pageTitle: segment.pageTitle,
    });
  }

  const {
    sources,
    statusBreakdown,
    meetingsAnalyzed,
    meetingsWithTranscript,
    meetingsWithoutTranscript,
  } = await getWeeklyMeetingSummarySources({
    accessToken,
    userEmail,
    meetings,
    insightByKey,
    segmentTitle: `${sectionName} / ${segment.pageTitle}`,
    seriesKey,
    sectionName,
    signal,
  });

  const weeklyInsight = isPlaceholder
    ? null
    : await generateWeeklyRollupInsight(segment.pageTitle, segment.monthLabel, sources);

  const { upsertWeeklyTranscriptSummary } = await import("@/features/meetings/server/weekly-transcript-store");

  try {
    const record = await upsertWeeklyTranscriptSummary({
      userEmail,
      seriesKey,
      sectionName,
      monthLabel: segment.monthLabel,
      weekNumber: segment.weekNumber,
      pageTitle: segment.pageTitle,
      segmentStartDate: formatDateKey(segment.startDate),
      segmentEndDate: formatDateKey(segment.endDate),
      meetingCount: meetings.length,
      meetingsAnalyzed,
      meetingsWithTranscript,
      meetingsWithoutTranscript,
      transcriptStatusBreakdown: statusBreakdown,
      insight: weeklyInsight,
      status: isPlaceholder ? "placeholder" : "published",
    });

    // The weekly items are now embedded directly in the WeeklyTranscriptSummary MongoDB document.
    // Fanout to separate tables is no longer needed.
  } catch (error: unknown) {
    logErrorTrace("Weekly DB upsert or fanout failed", error, {
      monthLabel: segment.monthLabel,
      sectionName,
      seriesKey,
      pageTitle: segment.pageTitle,
      status: getErrorStatus(error),
    });
    throw error;
  }

  return {
    pageTitle: segment.pageTitle,
    monthLabel: segment.monthLabel,
    sectionName,
    seriesKey,
    status: isPlaceholder ? "empty" : "created",
    meetingCount: meetings.length,
    summaryCount: sources.length,
  };
}

export { INTER_WEEK_DELAY_MS, INTER_WEEK_DELAY_CACHED_MS, sleep };
