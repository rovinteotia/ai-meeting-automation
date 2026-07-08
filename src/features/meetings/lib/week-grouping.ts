import type { OutlookEvent } from "@/features/meetings/types";

export type WeekGroupData = {
  meetings: OutlookEvent[];
  start: string;      // YYYY-MM-DD
  end: string;        // YYYY-MM-DD
  weekLabel: string;  // e.g. "July - Week 1"
  weekNumber: number; // 1-based index within the month
};

export type WeekGroups = Record<string, WeekGroupData>;

// Legacy type kept for backward compat — use string in new code
export const WEEK_NAMES = ["Week 1", "Week 2", "Week 3", "Week 4"] as const;
export type WeekName = (typeof WEEK_NAMES)[number];

const REPORTING_TIME_ZONE = "Asia/Kolkata";
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// ─── Date helpers ──────────────────────────────────────────────────────────────

export function formatDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: REPORTING_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "0000";
  const month = parts.find((p) => p.type === "month")?.value ?? "00";
  const day = parts.find((p) => p.type === "day")?.value ?? "00";
  return `${year}-${month}-${day}`;
}

function getMonthName(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleString("en-US", { month: "long" });
}

// ─── Calendar work-week spans ─────────────────────────────────────────────────

export type CalendarWeekSpan = {
  weekStart: Date;  // Monday (or 1st of month for partial first week)
  weekEnd: Date;    // Friday (or last day of month for partial last week)
  weekLabel: string; // "July - Week 1"
  weekNumber: number;
};

/**
 * Returns all Mon–Fri work-week spans for a given calendar month.
 * Partial weeks at the start/end of the month are included.
 *
 * Example for July 2026 (starts Wednesday):
 *   Week 1: Jul 01 (Wed) → Jul 03 (Fri)
 *   Week 2: Jul 06 (Mon) → Jul 10 (Fri)
 *   Week 3: Jul 13 (Mon) → Jul 17 (Fri)
 *   Week 4: Jul 20 (Mon) → Jul 24 (Fri)
 *   Week 5: Jul 27 (Mon) → Jul 31 (Thu)
 */
export function getCalendarMonthWorkWeeks(year: number, month: number): CalendarWeekSpan[] {
  const monthName = getMonthName(year, month);
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0); // last day of month

  const spans: CalendarWeekSpan[] = [];
  let weekNumber = 1;

  // Start from day 1 of the month
  let cursor = new Date(firstDay);

  while (cursor <= lastDay) {
    const dayOfWeek = cursor.getDay(); // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat

    // Find the Friday of this calendar week (or month end if earlier)
    let weekEnd = new Date(cursor);
    // If cursor is on a weekend, skip (shouldn't happen since we advance by Mon)
    // Move weekEnd to Friday of current week
    const daysUntilFriday = (5 - dayOfWeek + 7) % 7;
    weekEnd = new Date(cursor.getTime() + daysUntilFriday * MS_PER_DAY);

    // Cap at last day of month
    if (weekEnd > lastDay) weekEnd = new Date(lastDay);

    spans.push({
      weekStart: new Date(cursor),
      weekEnd: new Date(weekEnd),
      weekLabel: `${monthName} - Week ${weekNumber}`,
      weekNumber,
    });

    weekNumber++;

    // Advance cursor to next Monday after weekEnd
    const daysUntilMonday = (8 - weekEnd.getDay()) % 7 || 7;
    cursor = new Date(weekEnd.getTime() + daysUntilMonday * MS_PER_DAY);
  }

  return spans;
}

/**
 * Returns the Mon–Fri work-week span that JUST COMPLETED.
 *
 * - Weekend (Sat/Sun): the week that ended this past Friday.
 * - Weekday (Mon–Fri): the week that ended LAST Friday (current week still ongoing).
 *
 * Example (today = Sunday Jul 05):  → returns "July - Week 1" (Jul 01–03)
 * Example (today = Monday Jul 06):  → returns "July - Week 1" (Jul 01–03)  ← NOT Week 2!
 * Example (today = Sunday Jul 12):  → returns "July - Week 2" (Jul 06–10)
 */
export function getCurrentOrJustCompletedWorkWeek(): CalendarWeekSpan {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon … 6=Sat

  // Days since last Friday: Fri=0, Sat=1, Sun=2, Mon=3, Tue=4, Wed=5, Thu=6
  const daysSinceFriday = (dayOfWeek + 2) % 7;
  const friday = new Date(now.getTime() - daysSinceFriday * MS_PER_DAY);

  const fridayYear = friday.getFullYear();
  const fridayMonth = friday.getMonth();
  const allWeeks = getCalendarMonthWorkWeeks(fridayYear, fridayMonth);

  const fridayDateKey = formatDateKey(friday);
  const matched = allWeeks.find(
    (w) => formatDateKey(w.weekStart) <= fridayDateKey && fridayDateKey <= formatDateKey(w.weekEnd)
  );

  return matched ?? allWeeks[allWeeks.length - 1];
}


/**
 * Returns the previous full calendar month (year + 0-indexed month).
 * If today is July → returns June (month=5).
 */
export function getPreviousCalendarMonth(referenceDate: Date): { year: number; month: number } {
  const month = referenceDate.getMonth(); // 0-indexed
  const year = referenceDate.getFullYear();
  return month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 };
}

// ─── Legacy helpers (used by old rolling-window code) ─────────────────────────

/** @deprecated Use getCalendarMonthWorkWeeks instead */
export function getRollingThirtyDayRange(referenceDate: Date): { start: Date; end: Date } {
  const end = new Date(referenceDate.getTime());
  const start = new Date(referenceDate.getTime() - 30 * MS_PER_DAY);
  return { start, end };
}

// ─── Meeting groupers ──────────────────────────────────────────────────────────

/**
 * Group meetings into calendar work-week spans for a given month.
 * Returns a map keyed by weekLabel ("July - Week 1", etc.)
 */
export function groupMeetingsByCalendarWeeks(
  meetings: OutlookEvent[],
  year: number,
  month: number
): WeekGroups {
  const spans = getCalendarMonthWorkWeeks(year, month);
  const groups: WeekGroups = {};

  for (const span of spans) {
    groups[span.weekLabel] = {
      meetings: [],
      start: formatDateKey(span.weekStart),
      end: formatDateKey(span.weekEnd),
      weekLabel: span.weekLabel,
      weekNumber: span.weekNumber,
    };
  }

  for (const meeting of meetings) {
    const meetingDate = new Date(meeting.start.dateTime);
    for (const span of spans) {
      if (meetingDate >= span.weekStart && meetingDate <= new Date(span.weekEnd.getTime() + MS_PER_DAY)) {
        groups[span.weekLabel].meetings.push(meeting);
        break;
      }
    }
  }

  return groups;
}

/** Group meetings by subject (unchanged from before) */
export function groupMeetingsBySubject(meetings: OutlookEvent[]): Map<string, OutlookEvent[]> {
  const grouped = new Map<string, OutlookEvent[]>();
  for (const meeting of meetings) {
    const subject = (meeting.subject || "Untitled Meeting").trim();
    if (!grouped.has(subject)) grouped.set(subject, []);
    grouped.get(subject)!.push(meeting);
  }
  return grouped;
}

/** @deprecated Use groupMeetingsByCalendarWeeks instead */
export function groupMeetingsByWeek(meetings: OutlookEvent[], referenceDate: Date): WeekGroups {
  const { year, month } = getPreviousCalendarMonth(referenceDate);
  return groupMeetingsByCalendarWeeks(meetings, year, month);
}
