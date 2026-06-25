import "server-only";

import type { UpcomingMeeting } from "@/features/dashboard/types";
import { GraphCalendarEvent, mapGraphMeeting } from "@/features/dashboard/lib/dashboard-utils";
import { getMeetings } from "@/features/meetings/server/meetings-service";
import { API } from "@/shared/config/constants";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  logGraphApiFailure,
} from "@/server/clients/graph-client";
import { logErrorTrace } from "@/shared/observability/error-trace";

const ONE_DAY_IN_MS = 24 * 60 * 60 * 1000;
const ONE_WEEK_IN_MS = 7 * ONE_DAY_IN_MS;

interface GraphResponse<T> {
  value?: T[];
}

export async function fetchUpcomingMeetings(accessToken: string): Promise<UpcomingMeeting[]> {
  const now = new Date();
  const nextWeek = new Date(now.getTime() + ONE_WEEK_IN_MS);

  const params = new URLSearchParams({
    startDateTime: now.toISOString(),
    endDateTime: nextWeek.toISOString(),
    "$select": "id,subject,start,end,isOnlineMeeting,onlineMeeting,attendees",
    "$orderby": "start/dateTime asc",
    "$top": "50",
  });

  const url = `${API.GRAPH_BASE_URL}/me/calendarView?${params.toString()}`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });
  } catch (networkError) {
    logErrorTrace("Network error fetching dashboard meetings", networkError);
    return [];
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    await logGraphApiFailure("fetching dashboard meetings", res);
    return [];
  }

  const data = (await res.json()) as GraphResponse<GraphCalendarEvent>;
  const meetings = data.value ?? [];

  return meetings.map(mapGraphMeeting);
}

export async function fetchUpcomingMeetingDelta(
  accessToken: string,
  current = 0
): Promise<{ current: number; previous: number }> {
  const now = new Date();
  const previousWeekStart = new Date(now.getTime() - ONE_WEEK_IN_MS);

  const previousMeetings = await getMeetings(
    accessToken,
    previousWeekStart.toISOString(),
    now.toISOString(),
    "start/dateTime asc"
  );

  return {
    current,
    previous: previousMeetings.length,
  };
}
