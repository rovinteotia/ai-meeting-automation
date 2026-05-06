import "server-only";

import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { getMeetings } from "@/features/meetings/server/meetings.service";

const ONE_WEEK_IN_MS = 7 * 24 * 60 * 60 * 1000;

export async function getDashboardPageData() {
  return withDashboardSession(async (session) => {
    const now = new Date();
    const nextWeek = new Date(now.getTime() + ONE_WEEK_IN_MS);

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
  });
}
