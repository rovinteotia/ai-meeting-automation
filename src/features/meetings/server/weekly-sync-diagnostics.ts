// import "server-only";

import type { OutlookEvent } from "@/features/meetings/types";
import { getTranscriptEligibility } from "@/features/meetings/lib/meeting-transcript-eligibility";
import { getMeetingSeriesKey } from "@/features/meetings/lib/meeting-series-grouping";
import { getWeeklyCalendarMeetings } from "@/features/meetings/server/weekly-calendar-service";
import { getErrorStatus } from "@/features/meetings/server/llm-call-utils";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";
import { logErrorTrace } from "@/shared/observability/error-trace";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toUtcDateOnly(date: Date): Date {
  return new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  ));
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

export async function loadCalendarMeetings(
  accessToken: string,
  rangeStart: Date,
  rangeEnd: Date
): Promise<OutlookEvent[]> {
  try {
    return await getWeeklyCalendarMeetings(accessToken, rangeStart, addDays(rangeEnd, 1));
  } catch (error: unknown) {
    logErrorTrace("Weekly calendar Graph fetch failed", error, {
      status: getErrorStatus(error),
      requiredScope: "Calendars.Read",
    });
    throw error;
  }
}

export function countRawSeriesSegmentMeetings(
  meetings: OutlookEvent[],
  seriesKey: string,
  segmentStart: Date,
  segmentEnd: Date
): number {
  return meetings.filter((meeting) => {
    const meetingDate = toUtcDateOnly(new Date(meeting.start.dateTime));
    return (
      getMeetingSeriesKey(meeting) === seriesKey &&
      meetingDate >= segmentStart &&
      meetingDate <= segmentEnd
    );
  }).length;
}

export function logCalendarEventDiagnostics(meetings: OutlookEvent[]): void {
  meetings.forEach((meeting, index) => {
    const eligibility = getTranscriptEligibility(meeting);
    logWeeklySyncEvent("Weekly calendar event diagnostic", {
      index,
      id: meeting.id,
      subject: meeting.subject,
      seriesMasterId: meeting.seriesMasterId ?? null,
      startTime: meeting.start.dateTime,
      endTime: meeting.end.dateTime,
      isOnlineMeeting: meeting.isOnlineMeeting,
      onlineMeetingProvider: meeting.onlineMeetingProvider ?? null,
      joinUrl: meeting.onlineMeeting?.joinUrl ?? null,
      transcriptEligible: eligibility.eligible,
      eligibilityReason: eligibility.reason,
    });
  });
}
