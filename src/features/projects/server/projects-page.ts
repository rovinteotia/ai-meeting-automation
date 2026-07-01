import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import { getGroupChatsSnapshot } from "./projects-service";

export async function getProjectsPageData() {
  return withDashboardSession(async (session) => {
    return getGroupChatsSnapshot(session.accessToken);
  });
}
