import "server-only";

import { after } from "next/server";
import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import {
  getProjectsSnapshot,
  revalidateStaleProjects,
} from "@/features/projects/server/projects.service";
import { getAllStoredProjectInsights } from "@/features/projects/server/data/store";

/**
 * Fetches the projects page data using a stale-while-revalidate strategy:
 *
 * 1. FAST PATH (blocks response): Returns all cached projects from Supabase
 *    in a single batch query. Typical latency: 300–600ms.
 *
 * 2. BACKGROUND REVALIDATION (runs after response via `after()`): Analyzes
 *    stale/new chats with LLM and stores fresh results in Supabase so the
 *    next page visit is a full cache hit.
 *
 * This eliminates LLM latency from the critical path entirely.
 */
export async function getProjectsPageData() {
  return withDashboardSession(async (session) => {
    const storedProjects = await getAllStoredProjectInsights();

    if (storedProjects.length > 0) {
      after(async () => {
        const { staleChats } = await getProjectsSnapshot(session.accessToken);
        await revalidateStaleProjects(session.accessToken, staleChats);
      });

      return storedProjects;
    }

    const { projects, staleChats } = await getProjectsSnapshot(session.accessToken);

    if (staleChats.length > 0) {
      // `after()` schedules work to run after the response is sent.
      // LLM analysis never blocks the user — it runs in the background.
      after(() => {
        void revalidateStaleProjects(session.accessToken, staleChats);
      });
    }

    return projects;
  });
}
