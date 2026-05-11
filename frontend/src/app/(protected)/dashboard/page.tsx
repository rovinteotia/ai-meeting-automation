import {
  buildBarPercent,
  buildKpiDelta,
  fetchAnalysedMeetings,
  fetchAnalysedTodayCount,
  fetchDetailedRisks,
  fetchPendingActionItems,
  fetchRiskCounts,
  fetchUpcomingMeetingDelta,
  fetchUpcomingMeetings,
} from "@/features/dashboard/server/dashboard.service";
import type { KpiData } from "@/features/dashboard/dashboard.types";
import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { DashboardView } from "@/features/dashboard/components/DashboardView";

function createKpiData(value: number, previous: number, max: number, noun?: string): KpiData {
  const delta = buildKpiDelta(value, previous, noun);

  return {
    value,
    delta: delta.delta,
    deltaType: delta.deltaType,
    barPercent: buildBarPercent(value, max),
  };
}

export default async function DashboardPage() {
  return withDashboardSession(async (session) => {
    const [
      upcomingMeetings,
      upcomingDelta,
      analysedToday,
      risks,
      actionItems,
      analysedMeetings,
      detailedRisks,
    ] = await Promise.all([
      fetchUpcomingMeetings(session.accessToken),
      fetchUpcomingMeetingDelta(session.accessToken),
      fetchAnalysedTodayCount(),
      fetchRiskCounts(),
      fetchPendingActionItems(session.user?.name ?? ""),
      fetchAnalysedMeetings(),
      fetchDetailedRisks(),
    ]);

    const kpiMax = Math.max(
      upcomingDelta.current,
      analysedToday.current,
      risks.total,
      actionItems.totalCount,
      1
    );

    const upcomingKpi = createKpiData(upcomingDelta.current, upcomingDelta.previous, kpiMax);
    const analysedKpi = createKpiData(analysedToday.current, analysedToday.previous, kpiMax);
    const riskDelta = buildKpiDelta(risks.total, risks.previousWeekTotal);
    const riskKpi: KpiData = {
      value: risks.total,
      delta: riskDelta.delta,
      deltaType: riskDelta.deltaType,
      barPercent: buildBarPercent(risks.total, kpiMax),
    };
    const actionKpi: KpiData = {
      value: actionItems.totalCount,
      delta:
        actionItems.overdueCount > 0
          ? `${actionItems.overdueCount} overdue`
          : "No overdue tasks",
      deltaType: actionItems.overdueCount > 0 ? "negative" : "neutral",
      barPercent: buildBarPercent(actionItems.totalCount, kpiMax),
    };

    return (
      <DashboardView
        upcomingMeetings={upcomingMeetings}
        analysedMeetings={analysedMeetings}
        detailedRisks={detailedRisks}
        risks={risks}
        actionItems={actionItems}
        kpis={{
          upcoming: upcomingKpi,
          analysed: analysedKpi,
          risk: riskKpi,
          action: actionKpi,
        }}
      />
    );
  });
}
