import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import { getTasks } from "@/features/tasks/server/tasks-service";

export async function getTasksPageData() {
  return withDashboardSession(async () => {
    const userTasks = await getTasks();
    return { userTasks };
  });
}
