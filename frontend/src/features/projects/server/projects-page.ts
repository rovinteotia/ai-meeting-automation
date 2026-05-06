import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { getProjects } from "@/features/projects/server/projects.service";

export async function getProjectsPageData() {
  return withDashboardSession((session) => getProjects(session.accessToken));
}
