"use client";

import { useState } from "react";
import { AlertTriangle, CalendarDays, CheckCircle2, Sparkles } from "lucide-react";
import { AlertBanner } from "@/features/dashboard/components/AlertBanner";
import { ActionItemsPreview } from "@/features/dashboard/components/ActionItemsPreview";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import { RiskList } from "@/features/dashboard/components/RiskList";
import { UpcomingMeetings } from "@/features/dashboard/components/UpcomingMeetings";
import { AnalysedMeetings } from "@/features/dashboard/components/AnalysedMeetings";
import { UnprocessedMeetings } from "@/features/dashboard/components/UnprocessedMeetings";
import type {
  UpcomingMeeting,
  AnalysedMeeting,
  DashboardTab,
  KpiData,
  DetailedRisk,
  FailedAnalysis,
  RiskSummary,
  ActionItemsSummary,
} from "@/features/dashboard/types";

interface DashboardViewProps {
  upcomingMeetings: UpcomingMeeting[];
  analysedMeetings: AnalysedMeeting[];
  detailedRisks: DetailedRisk[];
  failedAnalyses: FailedAnalysis[];
  risks: RiskSummary;
  actionItems: ActionItemsSummary;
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
  failedAnalyses,
  risks,
  actionItems,
  kpis,
}: DashboardViewProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("upcoming");

  return (
    <div className="space-y-10 pb-10">
      <AlertBanner 
        highRiskCount={risks.counts.high} 
        unprocessedCount={failedAnalyses.length}
        onReview={() => setActiveTab("risks")}
        onReviewUnprocessed={() => setActiveTab("unprocessed")}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Upcoming Meetings (7 days)"
          value={kpis.upcoming.value}
          delta={kpis.upcoming.delta}
          deltaType={kpis.upcoming.deltaType}
          icon={CalendarDays}
          isActive={activeTab === "upcoming"}
          onClick={() => setActiveTab("upcoming")}
        />
        <KpiCard
          label="Analysed Meetings"
          value={kpis.analysed.value}
          delta={kpis.analysed.delta}
          deltaType={kpis.analysed.deltaType}
          icon={Sparkles}
          isActive={activeTab === "analysed"}
          onClick={() => setActiveTab("analysed")}
        />
        <KpiCard
          label="Risk Items"
          value={kpis.risk.value}
          delta={kpis.risk.delta}
          deltaType={kpis.risk.deltaType}
          icon={AlertTriangle}
          isActive={activeTab === "risks"}
          onClick={() => setActiveTab("risks")}
        />
        <KpiCard
          label="Action Items"
          value={kpis.action.value}
          delta={kpis.action.delta}
          deltaType={kpis.action.deltaType}
          icon={CheckCircle2}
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

        {activeTab === "unprocessed" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <UnprocessedMeetings failures={failedAnalyses} />
          </div>
        )}
      </div>
    </div>
  );
}
