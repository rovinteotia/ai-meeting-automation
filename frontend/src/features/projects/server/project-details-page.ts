import "server-only";

import { notFound } from "next/navigation";
import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { getProjectDetailsSnapshot } from "@/features/projects/server/projects.service";

export async function getProjectDetailsPageData(projectId: string) {
  return withDashboardSession(async (session) => {
    // Ensure the ID from the URL is decoded since Graph API chat IDs contain colons and @ symbols.
    const decodedId = decodeURIComponent(projectId);
    const project = await getProjectDetailsSnapshot(session.accessToken, decodedId);

    if (!project) {
      notFound();
    }

    return project;
  });
}
