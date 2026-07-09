import { getBusinessWeekSegments, type WeekSegment } from "@/features/meetings/lib/week-boundaries";

export const DEFAULT_WEEKLY_SYNC_ANCHOR_DATE = "2026-06-01";

function toUtcDateOnly(date: Date): Date {
  return new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  ));
}


export function parseAnchorDate(value: string | undefined): Date {
  const parsed = value ? new Date(`${value}T00:00:00.000Z`) : null;
  if (parsed && !Number.isNaN(parsed.getTime())) {
    return parsed;
  }

  return new Date(`${DEFAULT_WEEKLY_SYNC_ANCHOR_DATE}T00:00:00.000Z`);
}

export function getCompletedBusinessWeekSegments(
  anchorDate: Date,
  referenceDate: Date
): WeekSegment[] {
  const today = toUtcDateOnly(referenceDate);
  const segments = getBusinessWeekSegments(anchorDate, today);

  // A segment is considered fully completed only if its end date has passed today.
  return segments.filter((segment) => segment.endDate < today);
}
