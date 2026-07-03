import type { OutlookEvent } from "@/features/meetings/types";

export type WeekGroupData = {
  meetings: OutlookEvent[];
  start: string;
  end: string;
};

export type WeekGroups = Record<string, WeekGroupData>;

export const WEEK_NAMES = ["Week 1", "Week 2", "Week 3", "Week 4"] as const;

export function groupMeetingsByWeek(meetings: OutlookEvent[], sinceDate: Date): WeekGroups {
  const weeks: WeekGroups = {
    "Week 1": { meetings: [], start: "", end: "" },
    "Week 2": { meetings: [], start: "", end: "" },
    "Week 3": { meetings: [], start: "", end: "" },
    "Week 4": { meetings: [], start: "", end: "" },
  };

  // Pre-calculate date ranges for the 4 weeks
  for (let i = 0; i < 4; i++) {
    const weekStart = new Date(sinceDate.getTime() + i * 7 * 24 * 60 * 60 * 1000);
    const weekEnd = new Date(sinceDate.getTime() + (i * 7 + 6) * 24 * 60 * 60 * 1000);
    const key = `Week ${i + 1}`;
    weeks[key].start = weekStart.toISOString().slice(0, 10);
    weeks[key].end = weekEnd.toISOString().slice(0, 10);
  }

  if (meetings.length === 0) return weeks;

  const sorted = [...meetings].sort(
    (a, b) => new Date(a.start.dateTime).getTime() - new Date(b.start.dateTime).getTime()
  );

  const baseTime = sinceDate.getTime();

  for (const meeting of sorted) {
    const time = new Date(meeting.start.dateTime).getTime();
    const diffDays = Math.floor((time - baseTime) / (1000 * 60 * 60 * 24));

    if (diffDays < 7) {
      weeks["Week 1"].meetings.push(meeting);
    } else if (diffDays < 14) {
      weeks["Week 2"].meetings.push(meeting);
    } else if (diffDays < 21) {
      weeks["Week 3"].meetings.push(meeting);
    } else {
      weeks["Week 4"].meetings.push(meeting);
    }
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
