import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { notFound } from "next/navigation";
import { withDashboardSession } from "@/features/auth/server/session";
import type { Project } from "@/features/projects/types";
import { getChatById } from "@/features/projects/server/graph/service";

export async function getProjectDetailsPageData(projectId: string) {
  noStore();

  return withDashboardSession(async (session) => {
    // Check possible un-encoded/encoded variants just in case
    const candidateIds = [...new Set([projectId, decodeURIComponent(projectId)])];
    
    for (const id of candidateIds) {
      const chat = await getChatById(session.accessToken, id);
      if (chat) {
        const project: Project = {
          id: chat.id,
          name: chat.topic || "Untitled Group Chat",
          source: "teams-chat",
          confidence: 100,
          classification: "workstream",
          health: "on-track",
          summary: "Raw Teams Group Chat",
          contextSummary: "",
          keyCapabilities: [],
          techStack: [],
          stakeholders: [],
          businessOutcomes: [],
          knowledgeSources: [],
          objectives: [],
          currentWork: [],
          recentHighlights: [],
          nextSteps: [],
          blockers: [],
          participants: [],
          signals: [],
          sourceChatIds: [chat.id],
          sourceChatTitles: [chat.topic || "Untitled"],
          messageWindow: {
            messageCount: 0,
          },
          createdDateTime: chat.createdDateTime,
          lastUpdatedDateTime: chat.lastUpdatedDateTime,
          webUrl: chat.webUrl,
        };
        return project;
      }
    }

    notFound();
  });
}
