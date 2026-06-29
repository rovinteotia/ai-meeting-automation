import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import {
  fetchAnalysedMeetings,
  fetchDetailedRisks,
  fetchFailedAnalyses,
  fetchPendingActionItems,
  fetchRiskCounts,
  fetchUpcomingMeetingDelta,
  fetchUpcomingMeetings,
} from "./dashboard-service";
import { buildKpiDelta } from "@/features/dashboard/lib/dashboard-utils";
import type { KpiData } from "@/features/dashboard/types";

function createKpiData(value: number, previous: number, noun?: string): KpiData {
  const delta = buildKpiDelta(value, previous, noun);
  return {
    value,
    delta: delta.delta,
    deltaType: delta.deltaType,
  };
}

export async function getDashboardPageData() {
  return withDashboardSession(async (session) => {
    const userEmail = session.user?.email ?? "";

    const [
      upcomingMeetings,
      upcomingDelta,
      analysedData,
      risks,
      actionItems,
      detailedRisks,
      failedAnalyses,
    ] = await Promise.all([
      fetchUpcomingMeetings(session.accessToken),
      fetchUpcomingMeetingDelta(session.accessToken),
      fetchAnalysedMeetings(userEmail),
      fetchRiskCounts(userEmail),
      fetchPendingActionItems(userEmail),
      fetchDetailedRisks(userEmail),
      fetchFailedAnalyses(userEmail),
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

    return {
      upcomingMeetings,
      analysedMeetings,
      detailedRisks,
      failedAnalyses,
      risks,
      actionItems,
      kpis: {
        upcoming: upcomingKpi,
        analysed: analysedKpi,
        risk: riskKpi,
        action: actionKpi,
      },
    };
  });
}
