import { redirectOnGraphAuthError, requireDashboardSession } from "@/features/auth/server/dashboard-auth";
import { getMeetings } from "@/features/meetings/server/meetings.service";

const ONE_WEEK_IN_MS = 7 * 24 * 60 * 60 * 1000;

export async function getDashboardPageData() {
  const session = await requireDashboardSession();
  const now = new Date();
  const nextWeek = new Date(now.getTime() + ONE_WEEK_IN_MS);

  try {
    const upcomingMeetings = await getMeetings(
      session.accessToken,
      now.toISOString(),
      nextWeek.toISOString(),
      "start/dateTime asc"
    );

    return {
      userName: session.user?.name ?? "there",
      upcomingCount: upcomingMeetings.length,
    };
  } catch (error) {
    redirectOnGraphAuthError(error);
    throw error;
  }
}
