import {
  buildKpiDelta,
  fetchAnalysedMeetings,
  fetchDetailedRisks,
  fetchPendingActionItems,
  fetchRiskCounts,
  fetchUpcomingMeetingDelta,
  fetchUpcomingMeetings,
} from "@/features/dashboard/server/dashboard.service";
import type { KpiData } from "@/features/dashboard/types/dashboard.types";
import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { DashboardView } from "@/features/dashboard/components/DashboardView";

function createKpiData(value: number, previous: number, noun?: string): KpiData {
  const delta = buildKpiDelta(value, previous, noun);
  return {
    value,
    delta: delta.delta,
    deltaType: delta.deltaType,
  };
}

export default async function DashboardPage() {
  return withDashboardSession(async (session) => {
    const [
      upcomingMeetings,
      upcomingDelta,
      analysedData,
      risks,
      actionItems,
      detailedRisks,
    ] = await Promise.all([
      fetchUpcomingMeetings(session.accessToken),
      fetchUpcomingMeetingDelta(session.accessToken),
      fetchAnalysedMeetings(),
      fetchRiskCounts(),
      fetchPendingActionItems(session.user?.name ?? ""),
      fetchDetailedRisks(),
    ]);

    const {
      meetings: analysedMeetings,
      totalCount: analysedTotalCount,
      previousWeekCount: analysedPreviousCount,
    } = analysedData;

    const upcomingKpi = createKpiData(upcomingMeetings.length, upcomingDelta.previous);
    const analysedKpi = createKpiData(analysedTotalCount, analysedPreviousCount);

    const riskDelta = buildKpiDelta(risks.total, risks.previousWeekTotal);
    const riskKpi: KpiData = {
      value: risks.total,
      delta: riskDelta.delta,
      deltaType: riskDelta.deltaType,
    };

    const actionKpi: KpiData = {
      value: actionItems.totalCount,
      delta: actionItems.overdueCount > 0 ? `${actionItems.overdueCount} overdue` : "",
      deltaType: actionItems.overdueCount > 0 ? "negative" : "neutral",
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

