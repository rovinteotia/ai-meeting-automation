import "server-only";

import { fetchMeetingTranscript, getTranscriptQualityNotes } from "@/features/meetings/server/transcript-fetcher";
import { generateBestEffortInsight } from "@/features/meetings/server/transcript-ai-provider";
import { generateMultiTranscriptInsight } from "@/features/meetings/server/transcript-aggregation-provider";
import { publishWeeklyTranscriptToOneNote } from "@/features/onenote/server/onenote-transcript-service";
import { buildOneNoteHtmlPage, buildWeekSummaryPageHtml } from "@/features/onenote/lib/onenote-html-builder";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { getWeeklyInsightKey, toMeetingTranscriptInsight } from "@/features/meetings/server/weekly-transcript-aggregation";
import { getWeeklyTranscriptAggregationSystemPrompt } from "@/features/meetings/server/weekly-transcript-prompts";
import { getRecentTranscriptInsights } from "@/features/meetings/server/transcript-insight-store";
import type { TranscriptInsightRecord } from "@/features/meetings/server/transcript-insight-store";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";
import type { OutlookEvent } from "@/features/meetings/types";
import type { WeekGroupData } from "@/features/meetings/lib/week-grouping";

const INTER_MEETING_DELAY_MS = 3_000;
const INTER_WEEK_DELAY_MS = 15_000;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type WeekPipelineInput = {
  accessToken: string;
  userEmail: string;
  subject: string;
  weekLabel: string;  // e.g. "July - Week 1"
  weekData: WeekGroupData;
  insightByKey: Map<string, TranscriptInsightRecord>;
};

/**
 * Runs the 2-stage LLM pipeline for a single week and publishes to OneNote.
 * Stage 1: per-meeting transcript → structured insight (cached or LLM)
 * Stage 2: aggregate all insights → weekly summary via LLM
 */
export async function processAndPublishWeek(input: WeekPipelineInput): Promise<void> {
  const { accessToken, subject, weekLabel, weekData, insightByKey } = input;
  const { meetings: weekMeetings, start, end } = weekData;

  console.log(`[week-pipeline] Processing "${weekLabel}" (${weekMeetings.length} meetings) for "${subject}"`);

  // ── STAGE 1: Per-meeting LLM batch ────────────────────────────────────────
  const sources: Array<{
    meetingKey: string;
    subject: string;
    startTime: string;
    endTime: string;
    insight: MeetingTranscriptInsight;
  }> = [];

  for (let i = 0; i < weekMeetings.length; i++) {
    const meeting = weekMeetings[i];
    if (!meeting.onlineMeeting?.joinUrl) continue;

    const key = getWeeklyInsightKey(
      meeting.onlineMeeting.joinUrl,
      meeting.start.dateTime,
      meeting.end.dateTime
    );

    const storedInsight = insightByKey.get(key);
    if (storedInsight) {
      sources.push({
        meetingKey: key,
        subject: meeting.subject,
        startTime: meeting.start.dateTime,
        endTime: meeting.end.dateTime,
        insight: toMeetingTranscriptInsight(storedInsight),
      });
      console.log(`[week-pipeline]   ✓ Cache: ${meeting.subject}`);
      continue;
    }

    try {
      const transcriptResult = await fetchMeetingTranscript(
        accessToken,
        meeting.onlineMeeting.joinUrl,
        meeting.end.dateTime
      );

      if (!transcriptResult) {
        console.log(`[week-pipeline]   ⚠ No transcript: ${meeting.subject}`);
        continue;
      }

      const qualityNotes = getTranscriptQualityNotes(
        transcriptResult.fullTranscriptContent,
        transcriptResult.analysisTranscriptContent
      );

      const perMeetingInsight = await generateBestEffortInsight(
        meeting.subject,
        meeting.start.dateTime,
        meeting.end.dateTime,
        transcriptResult.transcriptContent,
        qualityNotes
      );

      if (perMeetingInsight) {
        sources.push({
          meetingKey: key,
          subject: meeting.subject,
          startTime: meeting.start.dateTime,
          endTime: meeting.end.dateTime,
          insight: { ...perMeetingInsight, raw_transcript: transcriptResult.fullTranscriptContent },
        });
        console.log(`[week-pipeline]   ✓ LLM: ${meeting.subject}`);
      }

      if (i < weekMeetings.length - 1) await sleep(INTER_MEETING_DELAY_MS);
    } catch (err) {
      logErrorTrace(`[week-pipeline] Failed to process meeting in ${weekLabel}`, err);
    }
  }

  // ── STAGE 2: Weekly aggregation LLM call ──────────────────────────────────
  let weeklyInsight: MeetingTranscriptInsight | null = null;

  if (sources.length > 0) {
    const aggregatedText = sources
      .map((s) => {
        const { raw_transcript, ...cleanInsight } = s.insight;
        return `Meeting: ${s.subject} (${s.startTime})\nInsight:\n${JSON.stringify(cleanInsight, null, 2)}`;
      })
      .join("\n---\n");

    try {
      const systemPrompt = getWeeklyTranscriptAggregationSystemPrompt(weekLabel);
      const multiInsight = await generateMultiTranscriptInsight(weekLabel, aggregatedText, systemPrompt);

      if (multiInsight) {
        weeklyInsight = {
          ...multiInsight,
          raw_transcript: `Aggregated from ${sources.length} meeting(s) in ${weekLabel}.`,
        };
        console.log(`[week-pipeline]   ✓ Aggregated: ${weekLabel}`);
      }
    } catch (err) {
      logErrorTrace(`[week-pipeline] Stage 2 aggregation failed for ${weekLabel}`, err);
    }
  }

  // ── Publish to OneNote ─────────────────────────────────────────────────────
  const bodyHtml = buildWeekSummaryPageHtml(weekLabel, weekMeetings, weeklyInsight, start, end);
  const fullHtml = buildOneNoteHtmlPage(weekLabel, bodyHtml);

  try {
    await publishWeeklyTranscriptToOneNote(accessToken, subject, weekLabel, fullHtml);
    console.log(`[week-pipeline] ✅ Published "${weekLabel}" to OneNote`);
  } catch (publishErr) {
    logErrorTrace(`[week-pipeline] Failed to publish ${weekLabel}`, publishErr);
  }
}

export { INTER_WEEK_DELAY_MS };
