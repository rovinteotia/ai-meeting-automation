import type { OutlookEvent } from "@/features/meetings/types/meeting-types";

const DISPLAY_LOCALE = "en-IN";
const DISPLAY_TIME_ZONE = "Asia/Kolkata";

export function parseGraphDateTime(dateStr: string, timeZone: string) {
  if (timeZone === "UTC" && !dateStr.endsWith("Z")) {
    return new Date(`${dateStr}Z`);
  }

  return new Date(dateStr);
}

export function getMeetingTimeState(meeting: OutlookEvent, now = new Date()) {
  const startDate = parseGraphDateTime(meeting.start.dateTime, meeting.start.timeZone);
  const endDate = parseGraphDateTime(meeting.end.dateTime, meeting.end.timeZone);
  const isToday = startDate.toDateString() === now.toDateString();
  const hasStarted = now > startDate;
  const isPastDay = new Date(startDate.toDateString()) < new Date(now.toDateString());

  return {
    startDate,
    endDate,
    isToday,
    hasStarted,
    isPastDay,
  };
}

export function formatMeetingDate(date: Date) {
  return date.toLocaleDateString(DISPLAY_LOCALE, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: DISPLAY_TIME_ZONE,
  });
}

export function formatMeetingTime(date: Date) {
  return date.toLocaleTimeString(DISPLAY_LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: DISPLAY_TIME_ZONE,
  });
}

