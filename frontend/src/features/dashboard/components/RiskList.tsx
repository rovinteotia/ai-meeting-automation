"use client";

import { AlertTriangle, AlertCircle, Info, ShieldCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DetailedRisk, RiskCounts } from "@/features/dashboard/dashboard.types";
import { cn } from "@/shared/utils/cn";

interface RiskListProps {
  risks: DetailedRisk[];
  counts: RiskCounts;
}

export function RiskList({ risks, counts }: RiskListProps) {
  const severityTabs = [
    { 
      id: "high", 
      label: "High", 
      icon: <AlertTriangle className="h-4 w-4" />, 
      color: "border-destructive/20 bg-destructive/5 text-destructive", 
      activeColor: "data-[state=active]:bg-destructive data-[state=active]:text-white" 
    },
    { 
      id: "medium", 
      label: "Medium", 
      icon: <AlertCircle className="h-4 w-4" />, 
      color: "border-warning/20 bg-warning/5 text-warning", 
      activeColor: "data-[state=active]:bg-warning data-[state=active]:text-white" 
    },
    { 
      id: "low", 
      label: "Low", 
      icon: <Info className="h-4 w-4" />, 
      color: "border-info/20 bg-info/5 text-info", 
      activeColor: "data-[state=active]:bg-info data-[state=active]:text-white" 
    },
  ];

  const filterRisks = (severity: string) => 
    risks.filter((r) => r.severity.toLowerCase() === severity.toLowerCase());

  return (
    <div className="rounded-2xl border bg-card/40 p-6 shadow-sm">
      {/* Section header */}
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Risk Analysis</h2>
          <p className="text-sm font-medium text-muted-foreground">Potential issues identified in meetings</p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground shadow-sm">
          <AlertTriangle className="h-6 w-6" />
        </div>
      </div>
      <Tabs defaultValue="high" className="w-full">
        <TabsList className="mb-8 h-12 w-full justify-start gap-4 bg-transparent p-0">
          {severityTabs.map((tab) => (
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
              {tab.icon}
              {tab.label}
              <span className="ml-1 rounded-lg bg-background/20 px-1.5 py-0.5 text-[10px]">
                {counts[tab.id as keyof RiskCounts]}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        {severityTabs.map((tab) => (
          <TabsContent key={tab.id} value={tab.id} className="mt-0 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="grid gap-4">
              {filterRisks(tab.id).length === 0 ? (
                <div className="flex min-h-48 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed bg-muted/20 text-muted-foreground">
                  <ShieldCheck className="h-10 w-10 opacity-20" />
                  <p className="text-sm font-semibold">No {tab.id} severity risks identified.</p>
                </div>
              ) : (
                filterRisks(tab.id).map((risk, index) => (
                  <div
                    key={index}
                    className="group flex flex-col gap-5 rounded-xl border bg-background p-5 transition-all hover:shadow-md md:flex-row md:items-start"
                  >
                    <div className="flex-1 space-y-3">
                      <div className="flex flex-col gap-2">
                        <h3 className="text-base font-bold leading-tight text-foreground group-hover:text-primary transition-colors">
                          {risk.risk}
                        </h3>
                        <div className="flex items-center gap-3 text-xs font-semibold text-muted-foreground/70">
                          <span className="flex items-center gap-1.5 rounded-lg bg-muted px-2 py-1 text-foreground">
                            {risk.meetingSubject}
                          </span>
                          <span className="text-[10px] uppercase tracking-widest">
                            Owner: {risk.owner || "Unassigned"}
                          </span>
                        </div>
                      </div>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {risk.mitigation}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center justify-end md:pt-1">
                      <span className={cn(
                        "rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] shadow-sm",
                        tab.id === 'high' ? "bg-destructive/10 text-destructive border border-destructive/20" :
                        tab.id === 'medium' ? "bg-warning/10 text-warning border border-warning/20" :
                        "bg-info/10 text-info border border-info/20"
                      )}>
                        {tab.label}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
