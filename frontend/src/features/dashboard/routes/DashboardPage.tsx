import { StatsCards } from "@/features/dashboard/components/StatsCards";
import { DashboardRiskChart } from "@/features/dashboard/components/DashboardRiskChart";
import { UpcomingMeetingsList } from "@/features/dashboard/components/UpcomingMeetingsList";
import { getDashboardPageData } from "@/features/dashboard/server/dashboard-page";

export default async function DashboardPage() {
  const { 
    userName, 
    upcomingCount, 
    upcomingMeetings,
    actionItemsCount, 
    riskAnalysisCount,
    riskSeverityDistribution
  } = await getDashboardPageData();

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Dashboard Overview</h1>
        <p className="text-lg text-muted-foreground">
          Welcome back, {userName}. Here&apos;s what&apos;s happening with your meetings.
        </p>
      </div>

      <StatsCards
        upcomingCount={upcomingCount}
        actionItemsCount={actionItemsCount}
        riskAnalysisCount={riskAnalysisCount}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <DashboardRiskChart distribution={riskSeverityDistribution} />
        <UpcomingMeetingsList meetings={upcomingMeetings} />
      </div>
    </div>
  );
}
