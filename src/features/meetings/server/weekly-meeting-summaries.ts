import "server-only";

import { llmEnv } from "@/shared/config/env";
import { TRANSCRIPT_SUMMARY_VERSION } from "@/shared/config/schema-versions";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { runWithConcurrency } from "@/shared/utils/run-with-concurrency";
import type { OutlookEvent } from "@/features/meetings/types";
import { LLM_CONCURRENCY, getErrorStatus } from "@/features/meetings/server/llm-call-utils";
import { generateBestEffortInsight } from "@/features/meetings/server/transcript-ai-provider";
import { getTranscriptQualityNotes } from "@/features/meetings/server/transcript-fetcher";
import { fetchWeeklyMeetingTranscript } from "@/features/meetings/server/weekly-transcript-fetcher";
import {
  markTranscriptInsightFailed,
  markTranscriptInsightProcessing,
  storeTranscriptInsight,
  type TranscriptInsightRecord,
} from "@/features/meetings/server/transcript-insight-store";
import {
  getWeeklyInsightKey,
  toMeetingTranscriptInsight,
  type WeeklyTranscriptSource,
} from "@/features/meetings/server/weekly-transcript-aggregation";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";

const ANALYSIS_METADATA = {
  modelName: llmEnv.LLM_MODEL_NAME,
  promptVersion: TRANSCRIPT_SUMMARY_VERSION,
} as const;

type SummaryInput = {
  accessToken: string;
  userEmail: string;
  meetings: OutlookEvent[];
  insightByKey: Map<string, TranscriptInsightRecord>;
  segmentTitle: string;
  seriesKey: string;
  sectionName: string;
};

function getMeetingJoinUrl(meeting: OutlookEvent): string | null {
  return meeting.onlineMeeting?.joinUrl?.trim() || null;
}

async function markMeetingFailed(
  input: SummaryInput,
  meeting: OutlookEvent,
  joinUrl: string,
  message: string
): Promise<void> {
  await markTranscriptInsightFailed({
    userEmail: input.userEmail,
    joinUrl,
    subject: meeting.subject,
    startTime: meeting.start.dateTime,
    endTime: meeting.end.dateTime,
    error: message,
    ...ANALYSIS_METADATA,
  });
}

async function buildGeneratedSource(
  input: SummaryInput,
  meeting: OutlookEvent,
  joinUrl: string,
  meetingKey: string
): Promise<WeeklyTranscriptSource | null> {
  await markTranscriptInsightProcessing({
    userEmail: input.userEmail,
    joinUrl,
    subject: meeting.subject,
    startTime: meeting.start.dateTime,
    endTime: meeting.end.dateTime,
    ...ANALYSIS_METADATA,
  });

  const transcript = await fetchWeeklyMeetingTranscript(input.accessToken, joinUrl, meeting.end.dateTime);
  if (transcript.status === "missing") {
    logWeeklySyncEvent("Weekly transcript fetch returned no usable transcript", {
      seriesKey: input.seriesKey,
      sectionName: input.sectionName,
      segmentTitle: input.segmentTitle,
      meetingId: meeting.id,
      meetingSubject: meeting.subject,
      reason: transcript.reason,
      teamsMeetingId: transcript.meetingId,
      transcriptId: transcript.transcriptId,
      transcriptCount: transcript.transcriptCount,
      closestTranscriptDiffMs: transcript.closestTranscriptDiffMs,
    });
    await markMeetingFailed(input, meeting, joinUrl, `Transcript fetch result: ${transcript.reason}`);
    return null;
  }

  const qualityNotes = getTranscriptQualityNotes(
    transcript.fullTranscriptContent,
    transcript.analysisTranscriptContent
  );
  const insight = await generateBestEffortInsight(
    meeting.subject,
    meeting.start.dateTime,
    meeting.end.dateTime,
    transcript.transcriptContent,
    qualityNotes
  );

  if (!insight) {
    await markMeetingFailed(input, meeting, joinUrl, "LLM returned no usable meeting summary.");
    return null;
  }

  await storeTranscriptInsight(
    input.userEmail,
    {
      meetingId: transcript.meetingId,
      transcriptId: transcript.transcriptId,
      joinUrl,
      subject: meeting.subject,
      startTime: meeting.start.dateTime,
      endTime: meeting.end.dateTime,
      transcriptCreatedAt: transcript.transcriptCreatedAt,
      speaker_key_points: insight.speaker_key_points,
      action_items: insight.action_items,
      key_decisions: insight.key_decisions,
      follow_up_activities: insight.follow_up_activities,
      risk_analysis: insight.risk_analysis,
      raw_summary: insight.raw_summary,
    },
    TRANSCRIPT_SUMMARY_VERSION,
    ANALYSIS_METADATA
  );

  return {
    meetingKey,
    subject: meeting.subject,
    startTime: meeting.start.dateTime,
    endTime: meeting.end.dateTime,
    insight: { ...insight, raw_transcript: "" },
  };
}

async function buildMeetingSource(
  input: SummaryInput,
  meeting: OutlookEvent
): Promise<WeeklyTranscriptSource | null> {
  const joinUrl = getMeetingJoinUrl(meeting);
  if (!joinUrl) {
    return null;
  }

  const meetingKey = getWeeklyInsightKey(joinUrl, meeting.start.dateTime, meeting.end.dateTime);
  const cachedInsight = input.insightByKey.get(meetingKey);
  if (cachedInsight) {
    return {
      meetingKey,
      subject: meeting.subject,
      startTime: meeting.start.dateTime,
      endTime: meeting.end.dateTime,
      insight: toMeetingTranscriptInsight(cachedInsight),
    };
  }

  try {
    return await buildGeneratedSource(input, meeting, joinUrl, meetingKey);
  } catch (error: unknown) {
    logErrorTrace("Weekly per-meeting summary failed", error, {
      segmentTitle: input.segmentTitle,
      seriesKey: input.seriesKey,
      sectionName: input.sectionName,
      meetingId: meeting.id,
      meetingSubject: meeting.subject,
      status: getErrorStatus(error),
    });
    return null;
  }
}

export async function getWeeklyMeetingSummarySources(
  input: SummaryInput
): Promise<WeeklyTranscriptSource[]> {
  const sources: WeeklyTranscriptSource[] = [];

  await runWithConcurrency(input.meetings, LLM_CONCURRENCY, async (meeting) => {
    const source = await buildMeetingSource(input, meeting);
    if (source) {
      sources.push(source);
    }
  });

  return sources.sort((left, right) => left.startTime.localeCompare(right.startTime));
}
