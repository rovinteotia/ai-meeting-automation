import "server-only";

import { getMeetings } from "@/features/meetings/server/meetings-service";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  groupMeetingsByCalendarWeeks,
  groupMeetingsBySubject,
  getPreviousCalendarMonth,
  getCalendarMonthWorkWeeks,
} from "@/features/meetings/lib/week-grouping";
import { clearOneNoteRuntimeCache } from "@/features/onenote/server/onenote-runtime-cache";
import { getRecentTranscriptInsights } from "@/features/meetings/server/transcript-insight-store";
import { getWeeklyInsightKey } from "@/features/meetings/server/weekly-transcript-aggregation";
import { processAndPublishWeek, sleep, INTER_WEEK_DELAY_MS } from "@/features/meetings/server/week-sync-pipeline";

/**
 * Manual sync: processes the entire previous calendar month.
 * Triggered by the "Test Monthly Sync" button in the UI.
 *
 * Example: Run on Jul 03 → processes all June work-weeks (Jun Week 1 … Jun Week 5).
 */
export async function syncMonthlyTranscriptsToOneNote(
  accessToken: string,
  userEmail: string
): Promise<{ success: boolean; message: string }> {
  clearOneNoteRuntimeCache();

  // Determine the previous full calendar month
  const { year, month } = getPreviousCalendarMonth(new Date());
  const weekSpans = getCalendarMonthWorkWeeks(year, month);

  // Build date window: first day of previous month → last day of previous month
  const windowStart = new Date(year, month, 1);
  const windowEnd = new Date(year, month + 1, 0, 23, 59, 59);

  console.log(`[monthly-sync] Processing ${weekSpans[0]?.weekLabel?.split(" - ")[0]} ${year} (${weekSpans.length} weeks)`);

  // Fetch all stored insights for the window
  const recentInsights = await getRecentTranscriptInsights(userEmail, windowStart);
  const insightByKey = new Map(
    recentInsights.map((r) => [getWeeklyInsightKey(r.joinUrl, r.startTime, r.endTime), r])
  );

  // Fetch all meetings for the month
  const allMeetings = await getMeetings(
    accessToken,
    windowStart.toISOString(),
    windowEnd.toISOString(),
    "start/dateTime asc"
  );

  const onlineMeetings = allMeetings.filter((m) => m.isOnlineMeeting && m.onlineMeeting?.joinUrl);
  const meetingsBySubject = groupMeetingsBySubject(onlineMeetings);

  // Process each meeting subject
  for (const [subject, meetings] of meetingsBySubject.entries()) {
    const weekGroups = groupMeetingsByCalendarWeeks(meetings, year, month);
    const weekEntries = Object.entries(weekGroups).filter(([, data]) => data.meetings.length > 0);

    for (let i = 0; i < weekEntries.length; i++) {
      const [weekLabel, weekData] = weekEntries[i];

      try {
        await processAndPublishWeek({ accessToken, userEmail, subject, weekLabel, weekData, insightByKey });
      } catch (err) {
        logErrorTrace(`[monthly-sync] Failed for ${weekLabel}`, err);
      }

      if (i < weekEntries.length - 1) {
        console.log(`[monthly-sync] ⏳ ${INTER_WEEK_DELAY_MS / 1000}s pause before next week...`);
        await sleep(INTER_WEEK_DELAY_MS);
      }
    }
  }

  return { success: true, message: "Monthly sync completed successfully" };
}
