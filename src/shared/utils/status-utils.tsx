import React from "react";
import { Circle, PauseCircle, CheckCircle2, XCircle } from "lucide-react";
import { format } from "date-fns";

export type StatusType = "open" | "in_progress" | "done" | "dismissed";

export interface StatusOption {
  value: StatusType;
  label: string;
  icon: React.ReactNode;
}

export const STATUS_OPTIONS: StatusOption[] = [
  { value: "open", label: "Open", icon: <Circle className="h-3.5 w-3.5 text-blue-600" /> },
  { value: "in_progress", label: "In progress", icon: <PauseCircle className="h-3.5 w-3.5 text-amber-600" /> },
  { value: "done", label: "Done", icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> },
  { value: "dismissed", label: "Dismissed", icon: <XCircle className="h-3.5 w-3.5 text-slate-500" /> },
];

export function formatDate(value: string | null | undefined, pattern: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return format(date, pattern);
}

export function getStatusCounts<T extends { status: string }>(
  items: T[]
): Record<string, number> {
  return items.reduce<Record<string, number>>(
    (counts, item) => {
      counts[item.status] += 1;
      return counts;
    },
    { open: 0, in_progress: 0, done: 0, dismissed: 0 }
  );
}
