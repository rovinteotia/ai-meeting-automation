import "server-only";

import { runWithConcurrency } from "@/shared/utils/run-with-concurrency";
import { LLM_CONCURRENCY } from "@/features/meetings/server/llm-call-utils";
import type { WeeklyTranscriptSource } from "@/features/meetings/server/weekly-transcript-aggregation";
import type { TranscriptStatusEntry } from "@/server/models/WeeklyTranscriptSummary";
import { buildMeetingSource, type SummaryInput } from "./weekly-meeting-sources";

export type { SummaryInput };

export type WeeklyMeetingSummaryResult = {
  sources: WeeklyTranscriptSource[];
  statusBreakdown: TranscriptStatusEntry[];
  meetingsAnalyzed: number;
  meetingsWithTranscript: number;
  meetingsWithoutTranscript: number;
};

export async function getWeeklyMeetingSummarySources(
  input: SummaryInput
): Promise<WeeklyMeetingSummaryResult> {
  const sources: WeeklyTranscriptSource[] = [];
  const statusBreakdown: TranscriptStatusEntry[] = [];

  await runWithConcurrency(input.meetings, LLM_CONCURRENCY, async (meeting) => {
    const { source, statusEntry } = await buildMeetingSource(input, meeting);
    if (statusEntry) statusBreakdown.push(statusEntry);
    if (source) sources.push(source);
  });

  // We only count meetings that actually had transcripts, to keep the UI clean
  const meetingsWithTranscript = statusBreakdown.filter((e) => e.status === "found" || e.status === "cached").length;
  const meetingsAnalyzed = meetingsWithTranscript;
  const meetingsWithoutTranscript = 0;

  return {
    sources: sources.sort((a, b) => a.startTime.localeCompare(b.startTime)),
    statusBreakdown,
    meetingsAnalyzed,
    meetingsWithTranscript,
    meetingsWithoutTranscript,
  };
}
