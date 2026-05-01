/**
 * Utility for calculating date filter parameters for the Microsoft Graph API.
 * Centralizes filtering logic to keep components and pages clean.
 */

export interface FilterParams {
  startFilter: string;
  endFilter: string;
  order: string;
  description: string;
}

/**
 * Generates ISO date strings and OData order clauses based on a filter key.
 * 
 * @param filter - The filter type (upcoming, prev_week, prev_month, prev_year, custom)
 * @param params - Optional raw search params for custom date ranges
 * @returns FilterParams object for the meeting service
 */
export function getFilterParams(
  filter: string,
  params: Record<string, string | undefined> = {}
): FilterParams {
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  let startFilter = "";
  let endFilter = "";
  let order = "start/dateTime asc";

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  };

  let description = "";

  switch (filter) {
    case "upcoming":
      startFilter = now.toISOString();
      description = "Upcoming meetings starting from today";
      break;

    case "prev_week": {
      const d = new Date(now);
      d.setDate(now.getDate() - 7);
      d.setHours(0, 0, 0, 0);
      startFilter = d.toISOString();
      endFilter = endOfToday.toISOString();
      order = "start/dateTime desc";
      description = `Last 7 days (${formatDate(d)} - ${formatDate(now)})`;
      break;
    }

    case "prev_month": {
      const d = new Date(now);
      d.setMonth(now.getMonth() - 1);
      d.setHours(0, 0, 0, 0);
      startFilter = d.toISOString();
      endFilter = endOfToday.toISOString();
      order = "start/dateTime desc";
      description = `Last 30 days (${formatDate(d)} - ${formatDate(now)})`;
      break;
    }

    case "prev_year": {
      const d = new Date(now);
      d.setFullYear(now.getFullYear() - 1);
      d.setHours(0, 0, 0, 0);
      startFilter = d.toISOString();
      endFilter = endOfToday.toISOString();
      order = "start/dateTime desc";
      description = `Past Year (${formatDate(d)} - ${formatDate(now)})`;
      break;
    }

    case "custom": {
      const start = params?.start ? new Date(params.start) : null;
      const end = params?.end ? new Date(params.end) : null;
      
      if (start) {
        start.setHours(0, 0, 0, 0);
        startFilter = start.toISOString();
      }
      
      if (end) {
        end.setHours(23, 59, 59, 999);
        endFilter = end.toISOString();
      }
      
      order = "start/dateTime desc";
      
      if (start && end) {
        description = `Custom range (${formatDate(start)} - ${formatDate(end)})`;
      } else if (start) {
        description = `Meetings after ${formatDate(start)}`;
      } else {
        description = "Custom date range";
      }
      break;
    }

    default:
      startFilter = now.toISOString();
      description = "Upcoming meetings";
      break;
  }

  return { startFilter, endFilter, order, description };
}
