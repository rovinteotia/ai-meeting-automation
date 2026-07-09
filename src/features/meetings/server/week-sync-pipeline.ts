import "server-only";

import { buildOneNoteHtmlPage, buildWeekSummaryPageHtml } from "@/features/onenote/lib/onenote-html-builder";
import { publishWeeklyTranscriptToOneNote } from "@/features/onenote/server/onenote-transcript-service";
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
  const { accessToken, userEmail, sectionName, seriesKey, segment, meetings, insightByKey } = input;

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

  const sources = await getWeeklyMeetingSummarySources({
    accessToken,
    userEmail,
    meetings,
    insightByKey,
    segmentTitle: `${sectionName} / ${segment.pageTitle}`,
    seriesKey,
    sectionName,
  });
  
  const weeklyInsight = isPlaceholder 
    ? null 
    : await generateWeeklyRollupInsight(segment.pageTitle, segment.monthLabel, sources);

  const { APP_CONFIG } = await import("@/shared/config/constants");
  const { upsertWeeklyTranscriptSummary } = await import("@/features/meetings/server/weekly-transcript-store");

  const onenotePageId: string | undefined = undefined;

  // OneNote publishing disabled — DB is now the primary store. 
  // Flip ONENOTE_PUBLISHING_ENABLED to re-enable.
  if (APP_CONFIG.ONENOTE_PUBLISHING_ENABLED) {
    const bodyHtml = buildWeekSummaryPageHtml(
      segment.pageTitle,
      meetings,
      weeklyInsight,
      formatDateKey(segment.startDate),
      formatDateKey(segment.endDate)
    );
    const fullHtml = buildOneNoteHtmlPage(segment.pageTitle, bodyHtml);

    try {
      await publishWeeklyTranscriptToOneNote(
        accessToken,
        sectionName,
        segment.pageTitle,
        fullHtml,
        pageState.existingPageId,
        pageState.sectionId
      );
    } catch (error: unknown) {
      logErrorTrace("Weekly OneNote publish failed", error, {
        monthLabel: segment.monthLabel,
        sectionName,
        seriesKey,
        pageTitle: segment.pageTitle,
        status: getErrorStatus(error),
        requiredScope: "Notes.ReadWrite",
      });
      throw error;
    }
  }

  // Primary write: Supabase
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
    insight: weeklyInsight,
    onenotePageId: onenotePageId,
    status: isPlaceholder ? "placeholder" : "published",
  });

  const { fanoutWeeklyItems } = await import("@/features/meetings/server/weekly-item-fanout");
  await fanoutWeeklyItems({
    summaryId: record.id,
    seriesKey: record.series_key,
    pageTitle: record.page_title,
    actionItems: record.action_items,
    riskItems: record.risk_items,
    decisionItems: record.decision_items,
    followUpActivities: record.follow_up_activities,
  });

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
