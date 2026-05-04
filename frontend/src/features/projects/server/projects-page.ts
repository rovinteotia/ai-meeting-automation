import { redirectOnGraphAuthError, requireDashboardSession } from "@/features/auth/server/dashboard-auth";
import { getProjects } from "@/features/projects/server/projects.service";

export async function getProjectsPageData() {
  const session = await requireDashboardSession();

  try {
    return await getProjects(session.accessToken);
  } catch (error) {
    redirectOnGraphAuthError(error);
    throw error;
  }
}
