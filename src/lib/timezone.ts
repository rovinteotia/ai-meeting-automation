import { formatInTimeZone, toZonedTime } from 'date-fns-tz';

export const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns the current date as a Date object adjusted for IST (if needed) 
 * or generally as standard Date, but when we save to DB or display, 
 * we format it using IST.
 */
export function getISTDate(): Date {
  // Using toZonedTime parses current date as IST. 
  // Native Date objects don't store timezones, they are Unix timestamps.
  // We recommend storing Date in MongoDB, and using `formatIST` to display.
  return new Date();
}

/**
 * Formats a Date object to a string in IST timezone.
 * @param date The date to format
 * @param formatStr date-fns format string (default: 'yyyy-MM-dd HH:mm:ssXXX')
 * @returns Formatted date string in IST
 */
export function formatIST(date: Date | string | number, formatStr: string = 'yyyy-MM-dd HH:mm:ssXXX'): string {
  return formatInTimeZone(date, IST_TIMEZONE, formatStr);
}

/**
 * Converts a UTC date to an IST Date object. Note: JS Date objects are inherently UTC based,
 * so this is useful primarily if you need to perform local time calculations.
 */
export function toISTTime(date: Date | string | number): Date {
  return toZonedTime(date, IST_TIMEZONE);
}
