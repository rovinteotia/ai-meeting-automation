import React from "react";
import { Circle, PauseCircle, CheckCircle2, XCircle } from "lucide-react";
import { format } from "date-fns";
import type { Task, TaskStatus } from "@/features/tasks/types";

export const TASK_STATUS_OPTIONS: Array<{
  value: TaskStatus;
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

export function getStatusCounts(tasks: Task[]): Record<TaskStatus, number> {
  return tasks.reduce<Record<TaskStatus, number>>(
    (counts, task) => {
      counts[task.status] += 1;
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

export function getDeadlineLabel(task: Task): string {
  if (task.deadlineText) return task.deadlineText;
  if (task.deadlineIso) return formatDate(task.deadlineIso, "MMM d, yyyy") ?? "Invalid date";
  return "None identified";
}

export function createTaskDraft(task: Task) {
  return {
    task: task.task,
    owner: task.owner,
    deadlineText: task.deadlineText,
    deadlineIso: task.deadlineIso,
    notes: task.notes,
    status: task.status,
  };
}
