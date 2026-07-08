export type WeekSegment = {
  monthLabel: string;
  weekNumber: number;
  startDate: Date;
  endDate: Date;
  pageTitle: string;
};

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

function isWeekday(date: Date): boolean {
  const day = date.getUTCDay();
  return day >= 1 && day <= 5;
}

function isSameUtcMonth(left: Date, right: Date): boolean {
  return (
    left.getUTCFullYear() === right.getUTCFullYear() &&
    left.getUTCMonth() === right.getUTCMonth()
  );
}

function getMonthLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    timeZone: "UTC",
  }).format(date);
}

function getWeekNumberInMonth(date: Date): number {
  const firstOfMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  let cursor = firstOfMonth;
  let weekNumber = 0;
  let wasInBusinessBlock = false;

  while (cursor <= date) {
    if (!isWeekday(cursor)) {
      wasInBusinessBlock = false;
      cursor = addDays(cursor, 1);
      continue;
    }

    if (!wasInBusinessBlock || cursor.getUTCDate() === 1 || cursor.getUTCDay() === 1) {
      weekNumber += 1;
    }

    wasInBusinessBlock = true;
    cursor = addDays(cursor, 1);
  }

  return weekNumber;
}

function buildSegment(startDate: Date, endDate: Date): WeekSegment {
  const monthLabel = getMonthLabel(startDate);
  const weekNumber = getWeekNumberInMonth(startDate);

  return {
    monthLabel,
    weekNumber,
    startDate,
    endDate,
    pageTitle: `${monthLabel} - Week ${weekNumber}`,
  };
}

export function getBusinessWeekSegments(rangeStart: Date, rangeEnd: Date): WeekSegment[] {
  const start = toUtcDateOnly(rangeStart);
  const end = toUtcDateOnly(rangeEnd);

  if (start > end) {
    return [];
  }

  const segments: WeekSegment[] = [];
  let segmentStart: Date | null = null;
  let cursor = start;

  while (cursor <= end) {
    if (!isWeekday(cursor)) {
      if (segmentStart) {
        segments.push(buildSegment(segmentStart, addDays(cursor, -1)));
        segmentStart = null;
      }
      cursor = addDays(cursor, 1);
      continue;
    }

    segmentStart ??= cursor;
    const nextDay = addDays(cursor, 1);
    const closesSegment =
      nextDay > end ||
      !isWeekday(nextDay) ||
      !isSameUtcMonth(cursor, nextDay);

    if (closesSegment) {
      segments.push(buildSegment(segmentStart, cursor));
      segmentStart = null;
    }

    cursor = nextDay;
  }

  return segments;
}
