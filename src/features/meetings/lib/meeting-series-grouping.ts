import type { OutlookEvent } from "@/features/meetings/types";
import type { WeekSegment } from "@/features/meetings/lib/week-boundaries";

export type MeetingSeriesGroup = {
  seriesKey: string;
  sectionName: string;
  meetings: OutlookEvent[];
};

export type SeriesWeekWorkItem = {
  seriesKey: string;
  sectionName: string;
  segment: WeekSegment;
  meetings: OutlookEvent[];
};

function normalizeSubject(subject: string): string {
  return subject.trim().replace(/\s+/g, " ").toLowerCase() || "untitled meeting";
}

function getSectionName(meeting: OutlookEvent): string {
  return meeting.subject.trim() || "Untitled Meeting";
}

export function getMeetingSeriesKey(meeting: OutlookEvent): string {
  const seriesMasterId = meeting.seriesMasterId?.trim();
  return seriesMasterId
    ? `series:${seriesMasterId}`
    : `subject:${normalizeSubject(meeting.subject)}`;
}

export function groupMeetingsBySeries(meetings: OutlookEvent[]): MeetingSeriesGroup[] {
  const groups = new Map<string, MeetingSeriesGroup>();

  for (const meeting of meetings) {
    const seriesKey = getMeetingSeriesKey(meeting);
    const existingGroup = groups.get(seriesKey);

    if (existingGroup) {
      existingGroup.meetings.push(meeting);
      continue;
    }

    groups.set(seriesKey, {
      seriesKey,
      sectionName: getSectionName(meeting),
      meetings: [meeting],
    });
  }

  return Array.from(groups.values()).sort((left, right) =>
    left.sectionName.localeCompare(right.sectionName)
  );
}

function toUtcDateOnly(date: Date): Date {
  return new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  ));
}

function isMeetingInSegment(meeting: OutlookEvent, segment: WeekSegment): boolean {
  const meetingDate = toUtcDateOnly(new Date(meeting.start.dateTime));
  return meetingDate >= segment.startDate && meetingDate <= segment.endDate;
}

export function buildSeriesWeekWorkItems(
  meetings: OutlookEvent[],
  segments: WeekSegment[]
): SeriesWeekWorkItem[] {
  const workItems: SeriesWeekWorkItem[] = [];

  for (const seriesGroup of groupMeetingsBySeries(meetings)) {
    for (const segment of segments) {
      const segmentMeetings = seriesGroup.meetings.filter((meeting) =>
        isMeetingInSegment(meeting, segment)
      );

      if (segmentMeetings.length === 0) {
        continue;
      }

      workItems.push({
        seriesKey: seriesGroup.seriesKey,
        sectionName: seriesGroup.sectionName,
        segment,
        meetings: segmentMeetings,
      });
    }
  }

  return workItems;
}
