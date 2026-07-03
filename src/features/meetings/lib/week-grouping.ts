import type { OutlookEvent } from "@/features/meetings/types";

export type WeekGroupData = {
  meetings: OutlookEvent[];
  start: string;
  end: string;
};

export type WeekGroups = Record<string, WeekGroupData>;

export const WEEK_NAMES = ["Week 1", "Week 2", "Week 3", "Week 4"] as const;
export type WeekName = (typeof WEEK_NAMES)[number];

const REPORTING_TIME_ZONE = "Asia/Kolkata";
const ROLLING_WINDOW_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getRollingThirtyDayRange(referenceDate: Date): {
  start: Date;
  end: Date;
} {
  const end = new Date(referenceDate.getTime());
  const start = new Date(referenceDate.getTime() - ROLLING_WINDOW_DAYS * MS_PER_DAY);
  return { start, end };
}

export function groupMeetingsByWeek(meetings: OutlookEvent[], referenceDate: Date): WeekGroups {
  const weeks: WeekGroups = {
    "Week 1": { meetings: [], start: "", end: "" },
    "Week 2": { meetings: [], start: "", end: "" },
    "Week 3": { meetings: [], start: "", end: "" },
    "Week 4": { meetings: [], start: "", end: "" },
  };

  const { start, end } = getRollingThirtyDayRange(referenceDate);
  const weekRanges = Array.from({ length: 4 }, (_, index) => {
    const weekStart = new Date(start.getTime() + index * 7 * MS_PER_DAY);
    const weekEndExclusive =
      index === 3
        ? new Date(end.getTime() + MS_PER_DAY)
        : new Date(Math.min(end.getTime() + MS_PER_DAY, start.getTime() + (index + 1) * 7 * MS_PER_DAY));

    return { weekStart, weekEndExclusive };
  });

  weekRanges.forEach(({ weekStart, weekEndExclusive }, index) => {
    const key = `Week ${index + 1}`;
    weeks[key].start = formatDateKey(weekStart);
    weeks[key].end = formatDateKey(new Date(weekEndExclusive.getTime() - MS_PER_DAY));
  });

  if (meetings.length === 0) return weeks;

  const sorted = [...meetings].sort(
    (a, b) => new Date(a.start.dateTime).getTime() - new Date(b.start.dateTime).getTime()
  );

  for (const meeting of sorted) {
    const meetingDate = new Date(meeting.start.dateTime);
    weekRanges.forEach(({ weekStart, weekEndExclusive }, index) => {
      if (meetingDate >= weekStart && meetingDate < weekEndExclusive) {
        weeks[`Week ${index + 1}` as const].meetings.push(meeting);
      }
    });
  }

  return weeks;
}

export function groupMeetingsBySubject(meetings: OutlookEvent[]): Map<string, OutlookEvent[]> {
  const grouped = new Map<string, OutlookEvent[]>();
  for (const meeting of meetings) {
    const subject = (meeting.subject || "Untitled Meeting").trim();
    if (!grouped.has(subject)) {
      grouped.set(subject, []);
    }
    grouped.get(subject)!.push(meeting);
  }
  return grouped;
}

function formatDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: REPORTING_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find(part => part.type === "year")?.value ?? "0000";
  const month = parts.find(part => part.type === "month")?.value ?? "00";
  const day = parts.find(part => part.type === "day")?.value ?? "00";
  return `${year}-${month}-${day}`;
}
