import "server-only";

import { notFound } from "next/navigation";
import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { getProjectDetailsSnapshot } from "@/features/projects/server/projects.service";

export async function getProjectDetailsPageData(projectId: string) {
  return withDashboardSession(async (session) => {
    const project = await getProjectDetailsSnapshot(session.accessToken, projectId);

    if (!project) {
      notFound();
    }

    return project;
  });
}
