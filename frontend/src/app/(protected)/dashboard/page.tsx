import { AlertTriangle, CalendarDays, CheckCircle2, Sparkles } from "lucide-react";
import { AlertBanner } from "@/features/dashboard/components/AlertBanner";
import { ActionItemsPreview } from "@/features/dashboard/components/ActionItemsPreview";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import { RiskChart } from "@/features/dashboard/components/RiskChart";
import { UpcomingMeetings } from "@/features/dashboard/components/UpcomingMeetings";
import {
  buildBarPercent,
  buildKpiDelta,
  fetchAnalysedTodayCount,
  fetchPendingActionItems,
  fetchRiskCounts,
  fetchUpcomingMeetingDelta,
  fetchUpcomingMeetings,
} from "@/features/dashboard/server/dashboard.service";
import type { KpiData } from "@/features/dashboard/dashboard.types";
import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";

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
    const [upcomingMeetings, upcomingDelta, analysedToday, risks, actionItems] =
      await Promise.all([
        fetchUpcomingMeetings(session.accessToken),
        fetchUpcomingMeetingDelta(session.accessToken),
        fetchAnalysedTodayCount(),
        fetchRiskCounts(),
        fetchPendingActionItems(session.user?.name ?? ""),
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
      <div className="space-y-8">
        <AlertBanner highRiskCount={risks.counts.high} />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Upcoming (7 days)"
            value={upcomingKpi.value}
            delta={upcomingKpi.delta}
            deltaType={upcomingKpi.deltaType}
            icon={CalendarDays}
            barPercent={upcomingKpi.barPercent}
            barColor="green"
          />
          <KpiCard
            label="Analysed meetings"
            value={analysedKpi.value}
            delta={analysedKpi.delta}
            deltaType={analysedKpi.deltaType}
            icon={Sparkles}
            barPercent={analysedKpi.barPercent}
            barColor="teal"
          />
          <KpiCard
            label="Risk analysis"
            value={riskKpi.value}
            delta={riskKpi.delta}
            deltaType={riskKpi.deltaType}
            icon={AlertTriangle}
            barPercent={riskKpi.barPercent}
            barColor={risks.total > 5 ? "red" : "amber"}
          />
          <KpiCard
            label="Action items"
            value={actionKpi.value}
            delta={actionKpi.delta}
            deltaType={actionKpi.deltaType}
            icon={CheckCircle2}
            barPercent={actionKpi.barPercent}
            barColor="amber"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <RiskChart counts={risks.counts} />
          <ActionItemsPreview items={actionItems.items} totalCount={actionItems.totalCount} />
        </div>

        <UpcomingMeetings meetings={upcomingMeetings} />
      </div>
    );
  });
}
