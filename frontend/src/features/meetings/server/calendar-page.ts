import "server-only";

import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { getFilterParams } from "@/features/meetings/lib/date-filters";
import { getMeetings } from "@/features/meetings/server/meetings.service";

type CalendarSearchParams = { [key: string]: string | undefined };

export async function getCalendarPageData(searchParams: Promise<CalendarSearchParams>) {
  const params = await searchParams;
  const filter = params.filter ?? "upcoming";
  const { startFilter, endFilter, order, description } = getFilterParams(filter, params);

  return withDashboardSession(async (session) => {
    const meetings = await getMeetings(session.accessToken, startFilter, endFilter, order);

    return {
      meetings,
      description,
      firstName: (session.user?.name ?? "User").split(" ")[0],
    };
  });
}
