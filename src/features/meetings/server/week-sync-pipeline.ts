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

async function pageNeedsRegeneration(input: WeekPipelineInput): Promise<{ needsRegeneration: boolean; existingPageId?: string; sectionId: string }> {
  const { accessToken, sectionName, segment } = input;

  try {
    const state = await getWeeklyTranscriptPageState(
      accessToken,
      sectionName,
      segment.pageTitle
    );

    if (state.existingPage) {
      // Check if it's a placeholder page
      const { getOneNotePageContent } = await import("@/features/onenote/server/onenote-page-service");
      const content = await getOneNotePageContent(accessToken, state.existingPage.id);
      
      // If content is null (404) or contains the placeholder, it needs regeneration
      if (!content || content.contentText.includes("No transcript available for this period")) {
        logWeeklySyncEvent("Weekly transcript segment regenerating placeholder page", {
          monthLabel: segment.monthLabel,
          sectionName,
          seriesKey: input.seriesKey,
          pageTitle: segment.pageTitle,
          pageId: state.existingPage.id,
        });
        return { needsRegeneration: true, existingPageId: state.existingPage.id, sectionId: state.sectionId };
      }

      logWeeklySyncEvent("Weekly transcript segment skipped because page exists", {
        monthLabel: segment.monthLabel,
        sectionName,
        seriesKey: input.seriesKey,
        pageTitle: segment.pageTitle,
        pageId: state.existingPage.id,
      });
      return { needsRegeneration: false, sectionId: state.sectionId };
    }

    return { needsRegeneration: true, sectionId: state.sectionId };
  } catch (error: unknown) {
    logErrorTrace("Weekly OneNote idempotency check failed", error, {
      monthLabel: segment.monthLabel,
      sectionName,
      seriesKey: input.seriesKey,
      pageTitle: segment.pageTitle,
      status: getErrorStatus(error),
      requiredScope: "Notes.ReadWrite",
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

  if (meetings.length === 0) {
    logWeeklySyncEvent("Weekly transcript segment skipped because no meetings matched", {
      monthLabel: segment.monthLabel,
      sectionName,
      seriesKey,
      pageTitle: segment.pageTitle,
    });
    return {
      pageTitle: segment.pageTitle,
      monthLabel: segment.monthLabel,
      sectionName,
      seriesKey,
      status: "empty",
      meetingCount: 0,
      summaryCount: 0,
    };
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
  const weeklyInsight = await generateWeeklyRollupInsight(
    segment.pageTitle,
    segment.monthLabel,
    sources
  );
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

  return {
    pageTitle: segment.pageTitle,
    monthLabel: segment.monthLabel,
    sectionName,
    seriesKey,
    status: "created",
    meetingCount: meetings.length,
    summaryCount: sources.length,
  };
}

export { INTER_WEEK_DELAY_MS, INTER_WEEK_DELAY_CACHED_MS };
