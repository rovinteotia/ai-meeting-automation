import { redirectOnGraphAuthError, requireDashboardSession } from "@/features/auth/server/dashboard-auth";
import { getFilterParams } from "@/features/meetings/lib/date-filters";
import { getMeetings } from "@/features/meetings/server/meetings.service";

type CalendarSearchParams = { [key: string]: string | undefined };

export async function getCalendarPageData(searchParams: Promise<CalendarSearchParams>) {
  const session = await requireDashboardSession();
  const params = await searchParams;
  const filter = params.filter ?? "upcoming";
  const { startFilter, endFilter, order, description } = getFilterParams(filter, params);

  try {
    const meetings = await getMeetings(session.accessToken, startFilter, endFilter, order);

    return {
      meetings,
      description,
      firstName: (session.user?.name ?? "User").split(" ")[0],
    };
  } catch (error) {
    redirectOnGraphAuthError(error);
    throw error;
  }
}
