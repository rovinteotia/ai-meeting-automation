import "server-only";

import { logErrorTrace } from "@/shared/observability/error-trace";
import { getErrorStatus } from "@/features/meetings/server/llm-call-utils";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";
import type { WeekPipelineInput } from "@/features/meetings/types";

export async function pageNeedsRegeneration(
  input: WeekPipelineInput
): Promise<{ needsRegeneration: boolean; existingPageId?: string; sectionId?: string }> {
  const { userEmail, seriesKey, sectionName, segment } = input;

  try {
    const { getWeeklyTranscriptSummaryByKey } = await import("@/features/meetings/server/weekly-transcript-store");
    const existingRecord = await getWeeklyTranscriptSummaryByKey(userEmail, seriesKey, segment.pageTitle);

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
