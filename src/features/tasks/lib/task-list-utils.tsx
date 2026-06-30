import type { Task, TaskStatus } from "@/features/tasks/types";
import { STATUS_OPTIONS, formatDate } from "@/shared/utils/status-utils";

export const TASK_STATUS_OPTIONS = STATUS_OPTIONS as Array<{
  value: TaskStatus;
  label: string;
  icon: React.ReactNode;
}>;

export function getStatusCounts(tasks: Task[]): Record<TaskStatus, number> {
  const counts = { open: 0, in_progress: 0, done: 0, dismissed: 0 };
  for (const task of tasks) {
    counts[task.status] += 1;
  }
  return counts;
}

export { formatDate };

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
