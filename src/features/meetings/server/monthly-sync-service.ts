import "server-only";

import { getMeetings } from "@/features/meetings/server/meetings-service";
import { fetchMeetingTranscript, getTranscriptQualityNotes } from "@/features/meetings/server/transcript-fetcher";
import { generateBestEffortInsight } from "@/features/meetings/server/transcript-ai-provider";
import { generateMultiTranscriptInsight } from "@/features/meetings/server/transcript-aggregation-provider";
import { publishWeeklyTranscriptToOneNote } from "@/features/onenote/server/onenote-transcript-service";
import { buildOneNoteHtmlPage, buildWeekSummaryPageHtml } from "@/features/onenote/lib/onenote-html-builder";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  groupMeetingsByWeek,
  groupMeetingsBySubject,
  getRollingThirtyDayRange,
  type WeekName,
} from "@/features/meetings/lib/week-grouping";
import { clearOneNoteRuntimeCache } from "@/features/onenote/server/onenote-runtime-cache";
import { getRecentTranscriptInsights } from "@/features/meetings/server/transcript-insight-store";
import {
  buildWeeklyAggregatedInsight,
  getWeeklyInsightKey,
  toMeetingTranscriptInsight,
} from "@/features/meetings/server/weekly-transcript-aggregation";
import { getWeeklyTranscriptAggregationSystemPrompt } from "@/features/meetings/server/weekly-transcript-prompts";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Small delay between LLM calls (per meeting) to avoid burst-rate issues */
const INTER_MEETING_DELAY_MS = 3_000;

/** Longer delay between weeks so the LLM TPM window fully resets */
const INTER_WEEK_DELAY_MS = 15_000;

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

// ─── Main export ─────────────────────────────────────────────────────────────

export async function syncMonthlyTranscriptsToOneNote(
  accessToken: string,
  userEmail: string
): Promise<{ success: boolean; message: string }> {
  const reportingDate = new Date();
  clearOneNoteRuntimeCache();

  const { start: windowStart, end: windowEnd } = getRollingThirtyDayRange(reportingDate);
  const reportingMonthLabel = "Last 30 Days";

  // ── Fetch all stored insights for the window ──────────────────────────────
  const recentInsights = await getRecentTranscriptInsights(userEmail, windowStart);
  const insightByKey = new Map(
    recentInsights.map((insight) => [
      getWeeklyInsightKey(insight.joinUrl, insight.startTime, insight.endTime),
      insight,
    ])
  );

  // ── Fetch all meetings for the rolling 30-day window ─────────────────────
  const allMeetings = await getMeetings(
    accessToken,
    windowStart.toISOString(),
    windowEnd.toISOString(),
    "start/dateTime asc"
  );

  const onlineMeetings = allMeetings.filter((m) => m.isOnlineMeeting && m.onlineMeeting?.joinUrl);
  const meetingsBySubject = groupMeetingsBySubject(onlineMeetings);

  // ── Process each meeting subject ──────────────────────────────────────────
  for (const [subject, meetings] of meetingsBySubject.entries()) {
    const weeklyGroups = groupMeetingsByWeek(meetings, reportingDate);
    const weekEntries = Object.entries(weeklyGroups);

    // ── Process each week individually (Stage 1 → Stage 2) ───────────────
    for (let weekIdx = 0; weekIdx < weekEntries.length; weekIdx++) {
      const [weekName, weekData] = weekEntries[weekIdx];
      const { meetings: weekMeetings, start, end } = weekData;

      console.log(`[monthly-sync] Processing ${weekName} (${weekMeetings.length} meetings) for "${subject}"`);

      // ── STAGE 1: Per-meeting LLM batch ─────────────────────────────────
      // Each meeting gets its own LLM call to produce a compact structured insight.
      // This keeps the per-call token count small and avoids TPM blowup.
      const sources: Array<{
        meetingKey: string;
        subject: string;
        startTime: string;
        endTime: string;
        insight: MeetingTranscriptInsight;
      }> = [];

      for (let meetingIdx = 0; meetingIdx < weekMeetings.length; meetingIdx++) {
        const meeting = weekMeetings[meetingIdx];
        if (!meeting.onlineMeeting?.joinUrl) continue;

        const key = getWeeklyInsightKey(
          meeting.onlineMeeting.joinUrl,
          meeting.start.dateTime,
          meeting.end.dateTime
        );

        // ── Use cached insight if available (no LLM call needed) ───────
        const storedInsight = insightByKey.get(key);
        if (storedInsight) {
          sources.push({
            meetingKey: key,
            subject: meeting.subject,
            startTime: meeting.start.dateTime,
            endTime: meeting.end.dateTime,
            insight: toMeetingTranscriptInsight(storedInsight),
          });
          console.log(`[monthly-sync]   ✓ Cache hit: ${meeting.subject} (${meeting.start.dateTime})`);
          continue;
        }

        // ── No cache: fetch transcript → run per-meeting LLM call ──────
        try {
          const transcriptResult = await fetchMeetingTranscript(
            accessToken,
            meeting.onlineMeeting.joinUrl,
            meeting.end.dateTime
          );

          if (!transcriptResult) {
            console.log(`[monthly-sync]   ⚠ No transcript: ${meeting.subject}`);
            continue;
          }

          const qualityNotes = getTranscriptQualityNotes(
            transcriptResult.fullTranscriptContent,
            transcriptResult.analysisTranscriptContent
          );

          // Stage 1 LLM call – produces a compact structured insight
          const perMeetingInsight = await generateBestEffortInsight(
            meeting.subject,
            meeting.start.dateTime,
            meeting.end.dateTime,
            transcriptResult.transcriptContent,  // already trimmed to 30k chars
            qualityNotes
          );

          if (perMeetingInsight) {
            sources.push({
              meetingKey: key,
              subject: meeting.subject,
              startTime: meeting.start.dateTime,
              endTime: meeting.end.dateTime,
              insight: {
                ...perMeetingInsight,
                raw_transcript: transcriptResult.fullTranscriptContent,
              },
            });
            console.log(`[monthly-sync]   ✓ LLM insight generated: ${meeting.subject}`);
          }

          // Small inter-meeting delay to avoid burst-rate 429s
          if (meetingIdx < weekMeetings.length - 1) {
            await sleep(INTER_MEETING_DELAY_MS);
          }
        } catch (err) {
          logErrorTrace(`[monthly-sync] Failed to process meeting ${meeting.id}`, err);
        }
      }

      // ── STAGE 2: Weekly aggregation LLM call ───────────────────────────
      // Send only the compact structured insights (no raw transcripts) to the
      // week-specific YAML prompt. Token payload is tiny – no TPM issues.
      let weeklyInsight: MeetingTranscriptInsight | null = null;

      if (sources.length > 0) {
        // Build a compact text block: only the structured fields, no raw transcripts
        const aggregatedText = sources
          .map((s) => {
            const { raw_transcript, ...cleanInsight } = s.insight;
            return `Meeting: ${s.subject} (${s.startTime})\nInsight:\n${JSON.stringify(cleanInsight, null, 2)}`;
          })
          .join("\n---\n");

        try {
          // Use per-week system prompt from weekly-transcript-prompts.ts
          const weekSystemPrompt = getWeeklyTranscriptAggregationSystemPrompt(weekName as WeekName);
          const multiInsight = await generateMultiTranscriptInsight(
            weekName,
            aggregatedText,
            weekSystemPrompt
          );

          if (multiInsight) {
            weeklyInsight = {
              ...multiInsight,
              raw_transcript: `Aggregated from ${sources.length} meeting(s) in ${weekName}.`,
            };
            console.log(`[monthly-sync]   ✓ ${weekName} aggregated successfully`);
          } else {
            weeklyInsight = buildWeeklyAggregatedInsight(weekName as WeekName, reportingMonthLabel, sources);
            console.log(`[monthly-sync]   ⚠ ${weekName}: LLM returned null, using fallback aggregation`);
          }
        } catch (err) {
          logErrorTrace(`[monthly-sync] Stage 2 aggregation failed for ${weekName}`, err);
          weeklyInsight = buildWeeklyAggregatedInsight(weekName as WeekName, reportingMonthLabel, sources);
        }
      }

      // ── Publish week page to OneNote ────────────────────────────────────
      const bodyHtml = buildWeekSummaryPageHtml(weekName, weekMeetings, weeklyInsight, start, end, reportingMonthLabel);
      const fullHtml = buildOneNoteHtmlPage(weekName, bodyHtml);
      try {
        await publishWeeklyTranscriptToOneNote(accessToken, subject, weekName, fullHtml);
        console.log(`[monthly-sync] ✅ Published ${weekName} to OneNote`);
      } catch (publishErr) {
        logErrorTrace(`[monthly-sync] Failed to publish ${weekName} to OneNote — continuing to next week`, publishErr);
      }

      // ── Inter-week delay: let TPM window reset before next week ─────────
      if (weekIdx < weekEntries.length - 1) {
        console.log(`[monthly-sync] ⏳ Waiting ${INTER_WEEK_DELAY_MS / 1000}s before processing next week...`);
        await sleep(INTER_WEEK_DELAY_MS);
      }
    }
  }

  return { success: true, message: "Sync completed successfully" };
}
