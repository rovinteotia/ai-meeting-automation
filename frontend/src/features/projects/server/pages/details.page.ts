import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { after } from "next/server";
import { notFound } from "next/navigation";
import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { getAllStoredProjectInsights } from "@/features/projects/server/data/store";
import {
  getCachedProjectDetails,
  getProjectDetailsSnapshot,
  revalidateProjectDetails,
} from "@/features/projects/server/projects.service";

function getCandidateProjectIds(projectId: string): string[] {
  return [...new Set([projectId, decodeURIComponent(projectId)])];
}

async function resolveProjectFromCandidates(
  accessToken: string,
  candidateIds: string[]
) {
  for (const candidateId of candidateIds) {
    const project = await getProjectDetailsSnapshot(accessToken, candidateId);

    if (project) {
      return project;
    }
  }

  return null;
}

export async function getProjectDetailsPageData(projectId: string) {
  noStore();

  return withDashboardSession(async (session) => {
    const candidateIds = getCandidateProjectIds(projectId);
    const storedProjects = await getAllStoredProjectInsights();

    const storedProjectMatch = storedProjects.find((project) =>
      candidateIds.includes(project.id)
    );

    if (storedProjectMatch) {
      after(() => {
        void revalidateProjectDetails(session.accessToken, storedProjectMatch.id, storedProjectMatch);
      });

      return storedProjectMatch;
    }

    for (const candidateId of candidateIds) {
      const cachedProject = await getCachedProjectDetails(candidateId);

      if (cachedProject) {
        after(() => {
          void revalidateProjectDetails(session.accessToken, candidateId, cachedProject);
        });

        return cachedProject;
      }
    }

    const resolvedProject = await resolveProjectFromCandidates(
      session.accessToken,
      candidateIds
    );

    if (resolvedProject) {
      return resolvedProject;
    }

    notFound();
  });
}
