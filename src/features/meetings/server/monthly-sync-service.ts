import "server-only";

import { getMeetings } from "@/features/meetings/server/meetings-service";
import { fetchMeetingTranscript } from "@/features/meetings/server/transcript-fetcher";
import { generateMultiTranscriptInsight } from "@/features/meetings/server/transcript-ai-provider";
import { publishWeeklyTranscriptToOneNote } from "@/features/onenote/server/onenote-transcript-service";
import { buildOneNoteHtmlPage, buildWeekSummaryPageHtml } from "@/features/onenote/lib/onenote-html-builder";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { groupMeetingsByWeek, groupMeetingsBySubject } from "@/features/meetings/lib/week-grouping";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";

export async function syncMonthlyTranscriptsToOneNote(
  accessToken: string,
  userEmail: string
): Promise<{ success: boolean; message: string }> {
  const days = 30;
  const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const toDate = new Date();

  // 1. Fetch meetings for the last 30 days
  const allMeetings = await getMeetings(
    accessToken,
    sinceDate.toISOString(),
    toDate.toISOString(),
    "start/dateTime asc"
  );

  // 2. Filter online meetings that have join URLs
  const onlineMeetings = allMeetings.filter(m => m.isOnlineMeeting && m.onlineMeeting?.joinUrl);

  // 3. Group by subject
  const meetingsBySubject = groupMeetingsBySubject(onlineMeetings);

  // 4. Process each subject
  for (const [subject, meetings] of meetingsBySubject.entries()) {
    if (meetings.length < 2) continue; // Only care about recurring meetings or meetings with multiple instances

    const weeklyGroups = groupMeetingsByWeek(meetings, sinceDate);

    for (const [weekName, weekData] of Object.entries(weeklyGroups)) {
      const { meetings: weekMeetings, start, end } = weekData;
      const monthName = new Date(start).toLocaleString("en-US", { month: "long" });
      const pageTitle = `${weekName} - ${monthName}`;

      const transcriptsTexts: string[] = [];

      for (const meeting of weekMeetings) {
        if (!meeting.onlineMeeting?.joinUrl) continue;

        try {
          const transcriptResult = await fetchMeetingTranscript(
            accessToken,
            meeting.onlineMeeting.joinUrl,
            meeting.end.dateTime
          );

          if (transcriptResult) {
            transcriptsTexts.push(`Meeting: ${meeting.subject} (${meeting.start.dateTime})\nTranscript:\n${transcriptResult.transcriptContent}`);
          }
        } catch (err) {
          logErrorTrace(`Failed to fetch transcript for meeting ${meeting.id}`, err);
        }

        // Small delay to respect Graph API limits
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      let bodyHtml: string;

      if (transcriptsTexts.length > 0) {
        const aggregatedText = transcriptsTexts.join("\n---\n");

        try {
          const multiInsight = await generateMultiTranscriptInsight(`Weekly (${weekName})`, aggregatedText);

          if (multiInsight) {
            const fakeInsight: MeetingTranscriptInsight = {
              ...multiInsight,
              raw_transcript: "Aggregated from recent meetings.",
            };

            bodyHtml = buildWeekSummaryPageHtml(weekName, weekMeetings, fakeInsight, start, end);
          } else {
            bodyHtml = buildWeekSummaryPageHtml(weekName, weekMeetings, null, start, end);
          }
        } catch (err) {
          logErrorTrace(`Failed to generate insight for ${subject} ${weekName}`, err);
          bodyHtml = buildWeekSummaryPageHtml(weekName, weekMeetings, null, start, end);
        }
      } else {
        bodyHtml = buildWeekSummaryPageHtml(weekName, weekMeetings, null, start, end);
      }

      // Generate FULL valid HTML for OneNote POST request
      const fullHtml = buildOneNoteHtmlPage(pageTitle, bodyHtml);
      
      // Publish to OneNote
      await publishWeeklyTranscriptToOneNote(accessToken, subject, pageTitle, fullHtml);

      // Artificial delay for LLM rate limits batching (60 seconds to guarantee no TPM limits)
      await new Promise(resolve => setTimeout(resolve, 60000));
    }
  }

  return { success: true, message: "Sync completed successfully" };
}
