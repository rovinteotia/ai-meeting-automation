import "server-only";

import type { ActionItemsSummary } from "@/features/dashboard/types";
import { getActionItemStatus } from "@/features/dashboard/lib/dashboard-utils";
import { getActiveTasks } from "@/features/tasks/server/tasks-service";

export async function fetchPendingActionItems(userEmail: string): Promise<ActionItemsSummary> {
  const tasks = await getActiveTasks(userEmail);
  const items = tasks.map((task) => ({
    id: String(task.id),
    title: task.task,
    dueDate: task.deadlineIso,
    deadlineStatus: getActionItemStatus(task.deadlineIso),
    status: task.status,
    meetingSubject: task.meetingSubject,
    owner: task.owner,
  }));

  const sortedItems = [...items].sort((a, b) => {
    const statusOrder = { overdue: 0, today: 1, upcoming: 2 };
    const statusDiff = statusOrder[a.deadlineStatus] - statusOrder[b.deadlineStatus];
    if (statusDiff !== 0) {
      return statusDiff;
    }

    const aTime = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    const bTime = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });

  return {
    items: sortedItems,
    totalCount: items.length,
    overdueCount: items.filter((item) => item.deadlineStatus === "overdue").length,
  };
}
