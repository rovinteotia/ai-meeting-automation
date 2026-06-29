import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import { getTasks } from "@/features/tasks/server/tasks-service";

export async function getTasksPageData() {
  return withDashboardSession(async (session) => {
    const userEmail = session.user?.email ?? "";
    const userTasks = await getTasks(userEmail);
    return { userTasks };
  });
}
