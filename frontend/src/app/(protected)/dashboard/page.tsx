import { redirectOnGraphAuthError, requireDashboardSession } from "@/features/auth/server/dashboard-auth";
import { StatsCards } from "@/features/dashboard/components/StatsCards";
import { getMeetings } from "@/features/meetings/server/meetings.service";

export default async function DashboardPage() {
  const session = await requireDashboardSession();

  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  let upcomingMeetings = [];

  try {
    upcomingMeetings = await getMeetings(
      session.accessToken,
      now.toISOString(),
      nextWeek.toISOString(),
      "start/dateTime asc"
    );
  } catch (error) {
    redirectOnGraphAuthError(error);
    throw error;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Dashboard Overview</h1>
        <p className="text-muted-foreground text-lg">
          Welcome back, {session.user?.name ?? "there"}. Here&apos;s what&apos;s happening with your meetings.
        </p>
      </div>

      <StatsCards upcomingCount={upcomingMeetings.length} />
    </div>
  );
}
