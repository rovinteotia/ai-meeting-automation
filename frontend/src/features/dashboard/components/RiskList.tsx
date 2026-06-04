"use client";

import type { LucideIcon } from "lucide-react";
import { AlertTriangle, AlertCircle, Info, ShieldCheck, Calendar, Circle, PauseCircle, CheckCircle2, XCircle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DetailedRisk, RiskCounts, RiskSeverityKey } from "@/features/dashboard/types";
import type { RiskItemStatus } from "@/features/risk-items/types";
import { cn } from "@/shared/utils/cn";

interface RiskListProps {
  risks: DetailedRisk[];
  counts: RiskCounts;
}

interface SeverityTab {
  id: RiskSeverityKey;
  label: string;
  icon: LucideIcon;
  color: string;
  activeColor: string;
}

const SEVERITY_TABS: SeverityTab[] = [
  {
    id: "high",
    label: "High",
    icon: AlertTriangle,
    color: "border-destructive/20 bg-destructive/5 text-destructive",
    activeColor: "data-[state=active]:bg-destructive data-[state=active]:text-white",
  },
  {
    id: "medium",
    label: "Medium",
    icon: AlertCircle,
    color: "border-warning/20 bg-warning/5 text-warning",
    activeColor: "data-[state=active]:bg-warning data-[state=active]:text-white",
  },
  {
    id: "low",
    label: "Low",
    icon: Info,
    color: "border-info/20 bg-info/5 text-info",
    activeColor: "data-[state=active]:bg-info data-[state=active]:text-white",
  },
];

function formatFetchedAt(isoString: string): string {
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return "Unknown date";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function RiskList({ risks, counts }: RiskListProps) {
  const risksBySeverity = SEVERITY_TABS.reduce<Record<RiskSeverityKey, DetailedRisk[]>>(
    (acc, tab) => {
      acc[tab.id] = risks.filter((risk) => risk.severity.toLowerCase() === tab.id);
      return acc;
    },
    { high: [], medium: [], low: [] }
  );

  return (
    <div className="rounded-2xl border bg-card/40 p-6 shadow-sm">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Risk Items</h2>
          <p className="text-sm font-medium text-muted-foreground">Potential issues identified in meetings</p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground shadow-sm">
          <AlertTriangle className="h-6 w-6" />
        </div>
      </div>
      <Tabs defaultValue="high" className="w-full">
        <TabsList className="mb-8 h-12 w-full justify-start gap-4 bg-transparent p-0">
          {SEVERITY_TABS.map((tab) => {
            const Icon = tab.icon;

            return (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className={cn(
                  "flex h-11 items-center gap-2.5 rounded-xl border px-6 text-xs font-black uppercase tracking-widest transition-all",
                  "data-[state=active]:border-none data-[state=active]:shadow-lg",
                  tab.color,
                  tab.activeColor
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
                <span className="ml-1 rounded-lg bg-background/20 px-1.5 py-0.5 text-[10px]">
                  {counts[tab.id]}
                </span>
              </TabsTrigger>
            );
          })}
        </TabsList>

        {SEVERITY_TABS.map((tab) => {
          const tabRisks = risksBySeverity[tab.id];

          return (
            <TabsContent
              key={tab.id}
              value={tab.id}
              className="mt-0 animate-in fade-in slide-in-from-bottom-2 duration-300"
            >
              <div className="grid gap-4">
                {tabRisks.length === 0 ? (
                  <div className="flex min-h-48 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed bg-muted/20 text-muted-foreground">
                    <ShieldCheck className="h-10 w-10 opacity-20" />
                    <p className="text-sm font-semibold">No {tab.id} severity risks identified.</p>
                  </div>
                ) : (
                  tabRisks.map((risk) => (
                    <div
                      key={risk.id}
                      className="group flex flex-col md:flex-row md:items-center justify-between gap-6 rounded-xl border bg-background p-5 transition-all hover:shadow-md"
                    >
                      <div className="flex flex-col gap-3 flex-1 min-w-0">
                        <div className="flex flex-col gap-2">
                          <h3 className="text-base font-bold leading-tight text-foreground group-hover:text-primary transition-colors">
                            {risk.risk}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-muted-foreground/70">
                            <span className="flex items-center gap-1.5 rounded-lg bg-muted px-2 py-1 text-foreground">
                              {risk.meetingSubject}
                            </span>
                          </div>
                        </div>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {risk.mitigation}
                        </p>
                      </div>

                      <div className="flex flex-col md:items-end gap-2 shrink-0">
                        <span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground/80">
                          Owner: {risk.owner || "Unassigned"}
                        </span>
                        <RiskStatusBadge status={risk.status} />
                        <span className="flex items-center gap-1 text-[10px] uppercase tracking-widest font-bold text-muted-foreground/60">
                          <Calendar className="h-3 w-3 shrink-0" />
                          {formatFetchedAt(risk.fetchedAt)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}

function RiskStatusBadge({ status }: { status: RiskItemStatus }) {
  switch (status) {
    case "open":
      return (
        <span className="flex items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-blue-700">
          <Circle className="h-3 w-3" />
          Open
        </span>
      );
    case "in_progress":
      return (
        <span className="flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-700">
          <PauseCircle className="h-3 w-3" />
          In Progress
        </span>
      );
    case "done":
      return (
        <span className="flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-emerald-700">
          <CheckCircle2 className="h-3 w-3" />
          Done
        </span>
      );
    case "dismissed":
      return (
        <span className="flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-700">
          <XCircle className="h-3 w-3" />
          Dismissed
        </span>
      );
    default:
      return null;
  }
}
