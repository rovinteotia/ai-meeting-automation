import React from "react";
import { Circle, PauseCircle, CheckCircle2, XCircle } from "lucide-react";
import { format } from "date-fns";
import type { RiskItem, RiskItemStatus } from "@/features/risk-items/types";

export const RISK_STATUS_OPTIONS: Array<{
  value: RiskItemStatus;
  label: string;
  icon: React.ReactNode;
}> = [
  { value: "open", label: "Open", icon: <Circle className="h-3.5 w-3.5 text-blue-600" /> },
  {
    value: "in_progress",
    label: "In progress",
    icon: <PauseCircle className="h-3.5 w-3.5 text-amber-600" />,
  },
  { value: "done", label: "Done", icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> },
  { value: "dismissed", label: "Dismissed", icon: <XCircle className="h-3.5 w-3.5 text-slate-500" /> },
];

export function getStatusCounts(risks: RiskItem[]): Record<RiskItemStatus, number> {
  return risks.reduce<Record<RiskItemStatus, number>>(
    (counts, risk) => {
      counts[risk.status] += 1;
      return counts;
    },
    { open: 0, in_progress: 0, done: 0, dismissed: 0 }
  );
}

export function formatDate(value: string | null | undefined, pattern: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return format(date, pattern);
}

export function getDeadlineLabel(risk: RiskItem): string {
  if (risk.deadlineText) return risk.deadlineText;
  if (risk.deadlineIso) return formatDate(risk.deadlineIso, "MMM d, yyyy") ?? "Invalid date";
  return "None identified";
}

export function createRiskDraft(risk: RiskItem) {
  return {
    risk: risk.risk,
    severity: risk.severity,
    mitigation: risk.mitigation,
    owner: risk.owner,
    deadlineText: risk.deadlineText,
    deadlineIso: risk.deadlineIso,
    notes: risk.notes,
    status: risk.status,
  };
}
