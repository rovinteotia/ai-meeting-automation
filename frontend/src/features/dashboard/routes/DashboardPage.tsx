import { StatsCards } from "@/features/dashboard/components/StatsCards";
import { getDashboardPageData } from "@/features/dashboard/server/dashboard-page";

export default async function DashboardPage() {
  const { userName, upcomingCount } = await getDashboardPageData();

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Dashboard Overview</h1>
        <p className="text-lg text-muted-foreground">
          Welcome back, {userName}. Here&apos;s what&apos;s happening with your meetings.
        </p>
      </div>

      <StatsCards upcomingCount={upcomingCount} />
    </div>
  );
}
