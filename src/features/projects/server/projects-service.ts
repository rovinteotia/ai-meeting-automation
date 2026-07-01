import "server-only";

import type { Project } from "@/features/projects/types";
import { getGroupChats } from "@/features/projects/server/graph/service";

export async function getGroupChatsSnapshot(accessToken: string): Promise<Project[]> {
  const chats = await getGroupChats(accessToken);
  if (chats.length === 0) return [];

  // Map raw group chats into the Project type expected by the UI.
  return chats.map((chat) => ({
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
  }));
}
