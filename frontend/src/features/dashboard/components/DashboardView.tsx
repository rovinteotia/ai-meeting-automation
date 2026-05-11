"use client";

import { useState } from "react";
import { AlertTriangle, CalendarDays, CheckCircle2, Sparkles } from "lucide-react";
import { AlertBanner } from "./AlertBanner";
import { ActionItemsPreview } from "./ActionItemsPreview";
import { KpiCard } from "./KpiCard";
import { RiskList } from "./RiskList";
import { UpcomingMeetings } from "./UpcomingMeetings";
import { AnalysedMeetings } from "./AnalysedMeetings";
import type {
  UpcomingMeeting,
  AnalysedMeeting,
  PendingActionItem,
  RiskCounts,
  DashboardTab,
  KpiData,
  DetailedRisk,
} from "../dashboard.types";

interface DashboardViewProps {
  upcomingMeetings: UpcomingMeeting[];
  analysedMeetings: AnalysedMeeting[];
  detailedRisks: DetailedRisk[];
  risks: {
    counts: RiskCounts;
    total: number;
    previousWeekTotal: number;
  };
  actionItems: {
    items: PendingActionItem[];
    totalCount: number;
    overdueCount: number;
  };
  kpis: {
    upcoming: KpiData;
    analysed: KpiData;
    risk: KpiData;
    action: KpiData;
  };
}

export function DashboardView({
  upcomingMeetings,
  analysedMeetings,
  detailedRisks,
  risks,
  actionItems,
  kpis,
}: DashboardViewProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("upcoming");

  return (
    <div className="space-y-10 pb-10">
      <AlertBanner 
        highRiskCount={risks.counts.high} 
        onReview={() => setActiveTab("risks")}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Upcoming (7 days)"
          value={kpis.upcoming.value}
          delta={kpis.upcoming.delta}
          deltaType={kpis.upcoming.deltaType}
          icon={CalendarDays}
          barPercent={kpis.upcoming.barPercent}
          barColor="green"
          isActive={activeTab === "upcoming"}
          onClick={() => setActiveTab("upcoming")}
        />
        <KpiCard
          label="Analysed meetings"
          value={kpis.analysed.value}
          delta={kpis.analysed.delta}
          deltaType={kpis.analysed.deltaType}
          icon={Sparkles}
          barPercent={kpis.analysed.barPercent}
          barColor="teal"
          isActive={activeTab === "analysed"}
          onClick={() => setActiveTab("analysed")}
        />
        <KpiCard
          label="Risk analysis"
          value={kpis.risk.value}
          delta={kpis.risk.delta}
          deltaType={kpis.risk.deltaType}
          icon={AlertTriangle}
          barPercent={kpis.risk.barPercent}
          barColor={risks.total > 5 ? "red" : "amber"}
          isActive={activeTab === "risks"}
          onClick={() => setActiveTab("risks")}
        />
        <KpiCard
          label="Action items"
          value={kpis.action.value}
          delta={kpis.action.delta}
          deltaType={kpis.action.deltaType}
          icon={CheckCircle2}
          barPercent={kpis.action.barPercent}
          barColor="amber"
          isActive={activeTab === "actions"}
          onClick={() => setActiveTab("actions")}
        />
      </div>

      <div className="min-h-[400px]">
        {activeTab === "upcoming" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <UpcomingMeetings meetings={upcomingMeetings} />
          </div>
        )}

        {activeTab === "analysed" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <AnalysedMeetings meetings={analysedMeetings} />
          </div>
        )}

        {activeTab === "risks" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <RiskList risks={detailedRisks} counts={risks.counts} />
          </div>
        )}

        {activeTab === "actions" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <ActionItemsPreview items={actionItems.items} />
          </div>
        )}
      </div>
    </div>
  );
}
