import "server-only";

import type { OutlookEvent } from "@/features/meetings/types";
import type { WeekSegment } from "@/features/meetings/lib/week-boundaries";
import type { TranscriptInsightRecord } from "@/features/meetings/server/transcript-insight-store";
import { buildOneNoteHtmlPage, buildWeekSummaryPageHtml } from "@/features/onenote/lib/onenote-html-builder";
import {
  getWeeklyTranscriptPageState,
  publishWeeklyTranscriptToOneNote,
} from "@/features/onenote/server/onenote-transcript-service";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { getErrorStatus } from "@/features/meetings/server/llm-call-utils";
import { getWeeklyMeetingSummarySources } from "@/features/meetings/server/weekly-meeting-summaries";
import { generateWeeklyRollupInsight } from "@/features/meetings/server/weekly-transcript-aggregation";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";

const INTER_WEEK_DELAY_MS = 15_000;
const INTER_WEEK_DELAY_CACHED_MS = 500;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type WeekPipelineInput = {
  accessToken: string;
  userEmail: string;
  seriesKey: string;
  sectionName: string;
  segment: WeekSegment;
  meetings: OutlookEvent[];
  insightByKey: Map<string, TranscriptInsightRecord>;
};

export type WeekPipelineResult = {
  pageTitle: string;
  monthLabel: string;
  sectionName: string;
  seriesKey: string;
  status: "created" | "skipped" | "empty";
  meetingCount: number;
  summaryCount: number;
};

function formatDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

async function pageNeedsRegeneration(input: WeekPipelineInput): Promise<{ needsRegeneration: boolean; existingPageId?: string; sectionId?: string }> {
  const { userEmail, seriesKey, sectionName, segment } = input;

  try {
    const { getWeeklyTranscriptSummaryByKey } = await import("@/features/meetings/server/weekly-transcript-store");
    const existingRecord = await getWeeklyTranscriptSummaryByKey(userEmail, seriesKey, segment.pageTitle);

    // Old OneNote-based check (commented out per migration instructions):
    // const state = await getWeeklyTranscriptPageState(
    //   accessToken,
    //   sectionName,
    //   segment.pageTitle
    // );
    // if (state.existingPage) {
    //   const { getOneNotePageContent } = await import("@/features/onenote/server/onenote-page-service");
    //   const content = await getOneNotePageContent(accessToken, state.existingPage.id);
    //   if (!content || content.contentText.includes("No transcript available for this period")) {
    //     return { needsRegeneration: true, existingPageId: state.existingPage.id, sectionId: state.sectionId };
    //   }
    //   return { needsRegeneration: false, sectionId: state.sectionId };
    // }
    // return { needsRegeneration: true, sectionId: state.sectionId };

    if (existingRecord) {
      if (existingRecord.status === "placeholder") {
        logWeeklySyncEvent("Weekly transcript segment regenerating placeholder page", {
          monthLabel: segment.monthLabel,
          sectionName,
          seriesKey,
          pageTitle: segment.pageTitle,
          pageId: existingRecord.id,
        });
        return { needsRegeneration: true, existingPageId: existingRecord.onenote_page_id ?? undefined };
      }

      logWeeklySyncEvent("Weekly transcript segment skipped because page exists", {
        monthLabel: segment.monthLabel,
        sectionName,
        seriesKey,
        pageTitle: segment.pageTitle,
        pageId: existingRecord.id,
      });
      return { needsRegeneration: false };
    }

    return { needsRegeneration: true };
  } catch (error: unknown) {
    logErrorTrace("Weekly idempotency check failed", error, {
      monthLabel: segment.monthLabel,
      sectionName,
      seriesKey: input.seriesKey,
      pageTitle: segment.pageTitle,
      status: getErrorStatus(error),
    });
    throw error;
  }
}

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

  let onenotePageId: string | undefined = undefined;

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
      // We don't easily get back the onenotePageId from publishWeeklyTranscriptToOneNote right now,
      // but it could be added if needed later.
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
  await upsertWeeklyTranscriptSummary({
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

export { INTER_WEEK_DELAY_MS, INTER_WEEK_DELAY_CACHED_MS };
