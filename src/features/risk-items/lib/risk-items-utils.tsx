import type { RiskItem, RiskItemStatus } from "@/features/risk-items/types";
import { STATUS_OPTIONS, formatDate } from "@/shared/utils/status-utils";

export const RISK_STATUS_OPTIONS = STATUS_OPTIONS as Array<{
  value: RiskItemStatus;
  label: string;
  icon: React.ReactNode;
}>;

export function getStatusCounts(risks: RiskItem[]): Record<RiskItemStatus, number> {
  const counts = { open: 0, in_progress: 0, done: 0, dismissed: 0 };
  for (const risk of risks) {
    counts[risk.status] += 1;
  }
  return counts;
}

export { formatDate };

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
