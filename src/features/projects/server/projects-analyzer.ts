import type { GraphChat, Project } from "@/features/projects/types";
import { normalizeStoredProject } from "@/features/projects/lib/project-normalizer";
import { analyzeChatAsProject } from "@/features/projects/server/ai/classifier.service";
import {
  cacheProjectAnalysis,
  getCachedProjectAnalysis,
  getProjectAnalysisCacheKey,
} from "@/features/projects/server/data/cache";
import {
  getChatMembers,
  getChatMessageSnippets,
} from "@/features/projects/server/graph/service";
import { resolveProjectKnowledgeContext } from "@/features/projects/server/analysis/knowledge.service";
import {
  getParticipantNames,
  getMemberRolePriority,
  getProjectManagerName,
  labelProjectManager,
} from "@/features/projects/server/graph/participants";
import { storeProjectInsight } from "@/features/projects/server/data/store";

export async function analyzeChatAndStore(
  accessToken: string,
  chat: GraphChat,
  staleProject: Project | null
): Promise<Project | null> {
  const chatTopic = chat.topic?.trim();
  if (!chatTopic) return null;

  const cacheKey = getProjectAnalysisCacheKey(chat);
  const inflight = getCachedProjectAnalysis(cacheKey);
  if (inflight) return inflight;

  const promise = runAnalysis(accessToken, chat, chatTopic, staleProject);
  return cacheProjectAnalysis(cacheKey, promise);
}

async function runAnalysis(
  accessToken: string,
  chat: GraphChat,
  chatTopic: string,
  staleProject: Project | null
): Promise<Project | null> {
  const [messages, members] = await Promise.all([
    getChatMessageSnippets(accessToken, chat.id),
    getChatMembers(accessToken, chat.id),
  ]);

  const knowledgeContext = await resolveProjectKnowledgeContext({
    chatTopic,
    messageContents: messages.map((m) => m.content),
  });

  const eligibleOwners = members
    .filter((m) => getMemberRolePriority(m) > 0)
    .map((m) => m.displayName?.trim())
    .filter((name): name is string => Boolean(name));

  const project = await analyzeChatAsProject(
    {
      chatId: chat.id,
      chatTopic,
      createdDateTime: chat.createdDateTime,
      lastUpdatedDateTime: chat.lastUpdatedDateTime,
      webUrl: chat.webUrl,
      messages,
      participantNames: getParticipantNames(members, messages),
      eligibleOwners,
    },
    knowledgeContext
  );

  if (!project) return staleProject;

  const managerName = getProjectManagerName(members);
  const participants = labelProjectManager(
    getParticipantNames(members, messages),
    managerName
  );
  const enriched: Project = normalizeStoredProject({ ...project, participants });

  if (!enriched.projectOwner && managerName) {
    enriched.projectOwner = `${managerName} (Project Manager)`;
  }

  await storeProjectInsight(enriched);
  return enriched;
}
