import "server-only";

import type { MeetingTranscriptInsight } from "@/features/meetings/types";
import type { TranscriptInsightRecord } from "@/features/meetings/server/transcript-insight-store";
import type { TranscriptInsight } from "@/features/meetings/lib/transcript-insight-schema";
import { dedupeByText, normalizeText } from "@/features/meetings/lib/transcript-insight-string-utils";
import { buildTranscriptFallbackInsight } from "@/features/meetings/lib/transcript-fallback";
import { generateMultiTranscriptInsight } from "@/features/meetings/server/transcript-aggregation-provider";
import { getWeeklyTranscriptAggregationSystemPrompt } from "@/features/meetings/server/weekly-transcript-prompts";
import { logErrorTrace } from "@/shared/observability/error-trace";

export type WeeklyTranscriptSource = {
  meetingKey: string;
  subject: string;
  startTime: string;
  endTime: string;
  insight: TranscriptInsightRecord | MeetingTranscriptInsight | TranscriptInsight;
};

export function toMeetingTranscriptInsight(
  record: TranscriptInsightRecord
): MeetingTranscriptInsight {
  return {
    speaker_key_points: record.speaker_key_points,
    action_items: record.action_items,
    key_decisions: record.key_decisions,
    follow_up_activities: record.follow_up_activities,
    risk_analysis: record.risk_analysis,
    raw_summary: record.raw_summary,
    raw_transcript: record.raw_summary,
  };
}

export function buildWeeklyAggregatedInsight(
  weekName: string,
  reportingMonthLabel: string,
  sources: WeeklyTranscriptSource[]
): MeetingTranscriptInsight {
  const insights = sources.map((source) => source.insight);
  const speaker_key_points = dedupeByText(
    insights.flatMap((insight) => insight.speaker_key_points),
    (item) => `${item.speaker}:${item.point}`,
    12
  );
  const action_items = dedupeByText(
    insights.flatMap((insight) => insight.action_items),
    (item) => `${item.task}:${item.owner ?? ""}:${item.deadline_text ?? ""}`,
    10
  );
  const key_decisions = dedupeByText(
    insights.flatMap((insight) => insight.key_decisions),
    (item) => item.decision,
    8
  );
  const follow_up_activities = dedupeByText(
    insights.flatMap((insight) => insight.follow_up_activities),
    (item) => `${item.activity}:${item.owner ?? ""}`,
    8
  );
  const risk_analysis = dedupeByText(
    insights.flatMap((insight) => insight.risk_analysis),
    (item) => `${item.risk}:${item.mitigation}`,
    8
  );

  return {
    speaker_key_points,
    action_items,
    key_decisions,
    follow_up_activities,
    risk_analysis,
    raw_summary: buildWeeklyRawSummary(weekName, reportingMonthLabel, sources, {
      speaker_key_points,
      action_items,
      key_decisions,
      follow_up_activities,
      risk_analysis,
      raw_summary: "",
      raw_transcript: "",
    }),
    raw_transcript: `Weekly aggregation for ${weekName}.`,
  };
}

function getSummaryOnlyPayload(source: WeeklyTranscriptSource) {
  return {
    subject: source.subject,
    startTime: source.startTime,
    endTime: source.endTime,
    raw_summary: source.insight.raw_summary,
    action_items: source.insight.action_items,
    risk_analysis: source.insight.risk_analysis,
    key_decisions: source.insight.key_decisions,
    follow_up_activities: source.insight.follow_up_activities,
    speaker_key_points: source.insight.speaker_key_points,
  };
}

function buildWeeklyRollupPromptInput(sources: WeeklyTranscriptSource[]): string {
  return sources
    .map((source) => JSON.stringify(getSummaryOnlyPayload(source), null, 2))
    .join("\n---\n");
}

export async function generateWeeklyRollupInsight(
  weekLabel: string,
  reportingMonthLabel: string,
  sources: WeeklyTranscriptSource[]
): Promise<MeetingTranscriptInsight | null> {
  if (sources.length === 0) {
    return null;
  }

  try {
    const systemPrompt = getWeeklyTranscriptAggregationSystemPrompt(weekLabel);
    const weeklyInsight = await generateMultiTranscriptInsight(
      weekLabel,
      buildWeeklyRollupPromptInput(sources),
      systemPrompt
    );

    if (weeklyInsight) {
      return {
        ...weeklyInsight,
        raw_transcript: `Aggregated from ${sources.length} meeting summary item(s).`,
      };
    }
  } catch (error: unknown) {
    logErrorTrace("Weekly rollup LLM aggregation failed", error, {
      weekLabel,
      reportingMonthLabel,
    });
  }

  return buildWeeklyAggregatedInsight(weekLabel, reportingMonthLabel, sources);
}

function buildWeeklyRawSummary(
  weekName: string,
  reportingMonthLabel: string,
  sources: WeeklyTranscriptSource[],
  insight: MeetingTranscriptInsight
): string {
  const topSummaryLines = dedupeByText(
    sources.map((source) => source.insight.raw_summary).filter(Boolean) as string[],
    (item) => item,
    3
  );
  const meetingCount = sources.length;
  const themes = [
    insight.key_decisions[0]?.decision,
    insight.action_items[0]?.task,
    insight.risk_analysis[0]?.risk,
  ].filter(Boolean) as string[];
  const themeText = themes.length ? ` Key themes: ${themes.join("; ")}.` : "";
  const summaryText = topSummaryLines.length ? ` ${topSummaryLines.join(" ")}` : "";

  return `Weekly transcript summary for ${weekName} - ${reportingMonthLabel} covering ${meetingCount} meeting(s).${themeText}${summaryText}`.trim();
}

export function buildFallbackWeeklyInsight(
  meetingSubject: string,
  transcriptContent: string
): MeetingTranscriptInsight {
  const fallback = buildTranscriptFallbackInsight(meetingSubject, transcriptContent);
  return {
    ...fallback,
    raw_transcript: transcriptContent,
  };
}

function parseUtcTimestamp(time: string | Date): number {
  if (time instanceof Date) return time.getTime();
  const timeStr = String(time).trim();
  // If the Microsoft Graph API omitted the timezone, forcefully append Z so it parses as UTC locally
  const normalizedTimeStr = (timeStr.includes("T") && !timeStr.includes("Z") && !timeStr.match(/[+-]\d\d:\d\d$/)) 
    ? `${timeStr}Z` 
    : timeStr;
  return new Date(normalizedTimeStr).getTime();
}

export function getWeeklyInsightKey(joinUrl: string, startTime: string, endTime: string): string {
  // Normalize timestamps to epoch-ms to eliminate format mismatches:
  // Graph API returns  "2026-06-01T05:00:00.0000000"  (no tz suffix)
  // Supabase returns   "2026-06-01T05:00:00+00:00"    (UTC offset)
  // Both represent the same instant but produce different raw strings.
  const startMs = parseUtcTimestamp(startTime);
  const endMs   = parseUtcTimestamp(endTime);
  const s = isNaN(startMs) ? startTime.trim() : String(startMs);
  const e = isNaN(endMs)   ? endTime.trim()   : String(endMs);
  return normalizeText(`${joinUrl.trim()}|${s}|${e}`);
}
