import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { after } from "next/server";
import { notFound } from "next/navigation";
import { withDashboardSession } from "@/features/auth/server/session";
import { getBatchStoredProjectInsights } from "@/features/projects/server/data/store";
import type { Project } from "@/features/projects/types";
import {
  getProjectAggregateDetailsSnapshot,
  getCachedProjectDetails,
  getProjectDetailsSnapshot,
  revalidateStaleProjects,
  revalidateProjectDetails,
} from "./projects-service";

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
    const aggregateSnapshot = await getProjectAggregateDetailsSnapshot(
      session.accessToken,
      projectId
    );

    if (aggregateSnapshot.project) {
      if (aggregateSnapshot.staleChats.length > 0) {
        after(() => {
          void revalidateStaleProjects(session.accessToken, aggregateSnapshot.staleChats);
        });
      }

      return aggregateSnapshot.project;
    }

    if (aggregateSnapshot.staleChats.length > 0) {
      after(() => {
        void revalidateStaleProjects(session.accessToken, aggregateSnapshot.staleChats);
      });
    }

    const storedMap = await getBatchStoredProjectInsights(candidateIds);

    let storedProjectMatch: Project | null = null;
    for (const id of candidateIds) {
      const match = storedMap.get(id);
      if (match) {
        storedProjectMatch = match.project_json;
        break;
      }
    }

    if (storedProjectMatch) {
      after(() => {
        void revalidateProjectDetails(session.accessToken, storedProjectMatch!.id, storedProjectMatch);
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
