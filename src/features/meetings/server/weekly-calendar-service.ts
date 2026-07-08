// import "server-only";

import type { OutlookEvent } from "@/features/meetings/types";
import { API } from "@/shared/config/constants";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  throwGraphApiFailure,
} from "@/server/clients/graph-client";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";

type CalendarViewPage = {
  value?: OutlookEvent[];
  "@odata.nextLink"?: string;
};

function buildCalendarViewUrl(rangeStart: Date, rangeEnd: Date): string {
  const params = new URLSearchParams({
    startDateTime: rangeStart.toISOString(),
    endDateTime: rangeEnd.toISOString(),
    "$select": "id,subject,seriesMasterId,start,end,isOnlineMeeting,onlineMeetingProvider,onlineMeeting,bodyPreview",
    "$orderby": "start/dateTime asc",
    "$top": "100",
  });

  return `${API.GRAPH_BASE_URL}/me/calendarView?${params.toString()}`;
}

async function fetchCalendarPage(
  accessToken: string,
  url: string
): Promise<CalendarViewPage> {
  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch (error: unknown) {
    logErrorTrace("Graph calendar page fetch failed", error, {
      requiredScope: "Calendars.Read",
    });
    throw error;
  }

  try {
    await assertGraphAuth(res);
    if (!res.ok) {
      await throwGraphApiFailure(
        "listing weekly calendar events; required scope Calendars.Read",
        res,
        "list weekly calendar events"
      );
    }
  } catch (error: unknown) {
    logErrorTrace("Graph calendar page response failed", error, {
      status: res.status,
      requiredScope: "Calendars.Read",
    });
    throw error;
  }

  return (await res.json()) as CalendarViewPage;
}

export async function getWeeklyCalendarMeetings(
  accessToken: string,
  rangeStart: Date,
  rangeEnd: Date
): Promise<OutlookEvent[]> {
  const meetings: OutlookEvent[] = [];
  let nextUrl: string | undefined = buildCalendarViewUrl(rangeStart, rangeEnd);

  while (nextUrl) {
    logWeeklySyncEvent("Weekly raw Graph calendar query", { url: nextUrl });
    const page = await fetchCalendarPage(accessToken, nextUrl);
    meetings.push(...(page.value ?? []));
    nextUrl = page["@odata.nextLink"];
  }

  return meetings;
}
