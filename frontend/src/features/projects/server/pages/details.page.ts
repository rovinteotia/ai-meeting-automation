import "server-only";

import { after } from "next/server";
import { notFound } from "next/navigation";
import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import {
  getCachedProjectDetails,
  getProjectDetailsSnapshot,
  revalidateProjectDetails,
} from "@/features/projects/server/projects.service";

export async function getProjectDetailsPageData(projectId: string) {
  return withDashboardSession(async (session) => {
    // Ensure the ID from the URL is decoded since Graph API chat IDs contain colons and @ symbols.
    const decodedId = decodeURIComponent(projectId);
    const cachedProject = await getCachedProjectDetails(decodedId);

    if (cachedProject) {
      after(() => {
        void revalidateProjectDetails(session.accessToken, decodedId, cachedProject);
      });

      return cachedProject;
    }

    const project = await getProjectDetailsSnapshot(session.accessToken, decodedId);

    if (!project) {
      notFound();
    }

    return project;
  });
}
