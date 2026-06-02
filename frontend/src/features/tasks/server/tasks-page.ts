import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import { getTasksForOwner } from "@/features/tasks/server/tasks-service";

export async function getTasksPageData() {
  return withDashboardSession(async (session) => {
    const userTasks = await getTasksForOwner(session.user);
    return { userTasks };
  });
}
