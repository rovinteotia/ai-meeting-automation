import "server-only";

import { getMeetings } from "@/features/meetings/server/meetings-service";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  groupMeetingsBySubject,
  groupMeetingsByCalendarWeeks,
  getCurrentOrJustCompletedWorkWeek,
  formatDateKey,
} from "@/features/meetings/lib/week-grouping";
import { clearOneNoteRuntimeCache } from "@/features/onenote/server/onenote-runtime-cache";
import { getRecentTranscriptInsights } from "@/features/meetings/server/transcript-insight-store";
import { getWeeklyInsightKey } from "@/features/meetings/server/weekly-transcript-aggregation";
import { processAndPublishWeek } from "@/features/meetings/server/week-sync-pipeline";

/**
 * Auto weekly sync: processes the just-completed Mon–Fri work week.
 * Designed to be triggered every Sunday night by a cron job.
 *
 * Example: Sunday Jul 05 night → processes "July - Week 1" (Jul 01–03).
 * Example: Sunday Jul 12 night → processes "July - Week 2" (Jul 06–10).
 */
export async function syncWeeklyTranscriptsToOneNote(
  accessToken: string,
  userEmail: string
): Promise<{ success: boolean; message: string; weekLabel: string }> {
  clearOneNoteRuntimeCache();

  const currentWeek = getCurrentOrJustCompletedWorkWeek();
  const { weekStart, weekEnd, weekLabel } = currentWeek;
  const year = weekStart.getFullYear();
  const month = weekStart.getMonth();

  console.log(`[weekly-sync] Processing "${weekLabel}": ${formatDateKey(weekStart)} → ${formatDateKey(weekEnd)}`);

  // Fetch stored insights within this week's date range
  const recentInsights = await getRecentTranscriptInsights(userEmail, weekStart);
  const insightByKey = new Map(
    recentInsights.map((r) => [getWeeklyInsightKey(r.joinUrl, r.startTime, r.endTime), r])
  );

  // Fetch meetings for this specific week
  const allMeetings = await getMeetings(
    accessToken,
    weekStart.toISOString(),
    new Date(weekEnd.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    "start/dateTime asc"
  );

  const onlineMeetings = allMeetings.filter((m) => m.isOnlineMeeting && m.onlineMeeting?.joinUrl);
  const meetingsBySubject = groupMeetingsBySubject(onlineMeetings);

  for (const [subject, meetings] of meetingsBySubject.entries()) {
    const weekGroups = groupMeetingsByCalendarWeeks(meetings, year, month);
    const weekData = weekGroups[weekLabel];

    if (!weekData || weekData.meetings.length === 0) {
      console.log(`[weekly-sync] No meetings found for "${weekLabel}" under "${subject}" — skipping`);
      continue;
    }

    try {
      await processAndPublishWeek({ accessToken, userEmail, subject, weekLabel, weekData, insightByKey });
    } catch (err) {
      logErrorTrace(`[weekly-sync] Failed for ${weekLabel} / ${subject}`, err);
    }
  }

  return { success: true, message: `Weekly sync completed for "${weekLabel}"`, weekLabel };
}
