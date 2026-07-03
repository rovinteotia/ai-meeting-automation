import type { MeetingTranscriptInsight } from "@/features/meetings/types";
import type { TranscriptInsightRecord } from "@/features/meetings/server/transcript-insight-store";
import { dedupeByText, normalizeText } from "@/features/meetings/lib/transcript-insight-string-utils";
import { buildTranscriptFallbackInsight } from "@/features/meetings/lib/transcript-fallback";

export type WeeklyTranscriptSource = {
  meetingKey: string;
  subject: string;
  startTime: string;
  endTime: string;
  insight: TranscriptInsightRecord | MeetingTranscriptInsight;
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

export function getWeeklyInsightKey(joinUrl: string, startTime: string, endTime: string): string {
  return normalizeText(`${joinUrl}|${startTime}|${endTime}`);
}
