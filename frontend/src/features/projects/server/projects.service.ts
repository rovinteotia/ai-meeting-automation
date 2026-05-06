import { z } from "zod";
import type {
  GraphChat,
  GraphChatMember,
  GraphChatMessage,
  Project,
} from "@/features/projects/project.types";
import { API } from "@/config/constants";
import {
  GraphChatMemberSchema,
  GraphChatMessageSchema,
  GraphChatSchema,
  GraphCollectionResponseSchema,
} from "@/features/projects/lib/project.schemas";
import {
  analyzeChatAsProject,
  type ChatMessageSnippet,
} from "@/features/projects/server/project-ai.service";
import {
  getLatestStoredProjectInsight,
  getStoredProjectInsight,
  storeProjectInsight,
} from "@/features/projects/server/project-store";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  GraphAuthError,
} from "@/server/clients/graph-client";

const MAX_MESSAGES_PER_CHAT = 50;
const MAX_MESSAGE_CHARS = 500;
const PROJECT_ANALYSIS_CONCURRENCY = 2;
const PROJECT_ANALYSIS_RUNTIME_CACHE_TTL_MS = 10 * 60 * 1000;

type ProjectAnalysisCacheEntry = {
  expiresAt: number;
  promise: Promise<Project | null>;
};

const projectAnalysisRuntimeCache = new Map<string, ProjectAnalysisCacheEntry>();

function getProjectAnalysisCacheKey(chat: GraphChat): string {
  return `${chat.id}:${chat.lastUpdatedDateTime ?? "unknown"}`;
}

function getCachedProjectAnalysis(
  cacheKey: string
): Promise<Project | null> | null {
  const cached = projectAnalysisRuntimeCache.get(cacheKey);

  if (!cached) {
    return null;
  }

  if (cached.expiresAt <= Date.now()) {
    projectAnalysisRuntimeCache.delete(cacheKey);
    return null;
  }

  return cached.promise;
}

function cacheProjectAnalysis(
  cacheKey: string,
  promise: Promise<Project | null>
): Promise<Project | null> {
  projectAnalysisRuntimeCache.set(cacheKey, {
    expiresAt: Date.now() + PROJECT_ANALYSIS_RUNTIME_CACHE_TTL_MS,
    promise,
  });

  void promise.catch(() => {
    projectAnalysisRuntimeCache.delete(cacheKey);
  });

  return promise;
}

function isProjectEligibleChat(chat: GraphChat): boolean {
  return (chat.chatType === "group" || chat.chatType === "meeting") && Boolean(chat.topic?.trim());
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function sanitizeMessageContent(content?: string | null): string {
  if (!content) {
    return "";
  }

  return decodeHtmlEntities(
    content
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  ).slice(0, MAX_MESSAGE_CHARS);
}

function mapMessageToSnippet(message: GraphChatMessage): ChatMessageSnippet | null {
  const content = sanitizeMessageContent(message.body?.content);

  if (!content) {
    return null;
  }

  return {
    author: message.from?.user?.displayName?.trim() || "Unknown participant",
    createdDateTime: message.createdDateTime,
    content,
  };
}

function getParticipantNames(
  members: GraphChatMember[],
  messages: ChatMessageSnippet[]
): string[] {
  const memberNames = [
    ...new Set(
      members
        .map((member) => member.displayName?.trim())
        .filter((name): name is string => Boolean(name))
    ),
  ];

  if (memberNames.length > 0) {
    return memberNames;
  }

  return [
    ...new Set(
      messages
        .map((message) => message.author.trim())
        .filter((name): name is string => Boolean(name))
    ),
  ];
}

function getMemberRolePriority(member: GraphChatMember): number {
  const normalizedRoles = (member.roles ?? []).map((role) => role.trim().toLocaleLowerCase());

  if (normalizedRoles.some((role) => role.includes("owner"))) {
    return 3;
  }

  if (normalizedRoles.some((role) => role.includes("organizer"))) {
    return 2;
  }

  if (normalizedRoles.some((role) => role.includes("admin"))) {
    return 1;
  }

  return 0;
}

function getProjectManagerName(members: GraphChatMember[]): string | null {
  const rankedMembers = members
    .map((member) => ({
      name: member.displayName?.trim() ?? "",
      priority: getMemberRolePriority(member),
    }))
    .filter((member) => member.name && member.priority > 0)
    .sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name));

  return rankedMembers[0]?.name ?? null;
}

function labelProjectManager(participants: string[], projectManagerName: string | null): string[] {
  if (participants.length === 0 || !projectManagerName) {
    return participants;
  }

  const normalizedProjectManagerName = projectManagerName.trim().toLocaleLowerCase();

  return participants.map((participant) => {
    const normalizedParticipant = participant.trim().toLocaleLowerCase();
    if (normalizedParticipant !== normalizedProjectManagerName) {
      return participant;
    }

    return `${participant} (Project Manager)`;
  });
}

function parseChatMembersPayload(rawData: unknown, chatId: string): {
  members: GraphChatMember[];
  nextLink: string;
} {
  const parsed = z
    .object({
      value: z.array(z.unknown()).optional(),
      "@odata.nextLink": z.string().optional(),
    })
    .safeParse(rawData);

  if (!parsed.success) {
    logErrorTrace("Microsoft Graph returned an unexpected chat members payload shape", parsed.error, {
      chatId,
    });
    return { members: [], nextLink: "" };
  }

  const members = (parsed.data.value ?? [])
    .map((item) => GraphChatMemberSchema.safeParse(item))
    .flatMap((result) => {
      if (result.success) {
        return [result.data];
      }

      logErrorTrace("Microsoft Graph returned an invalid chat member entry", result.error, {
        chatId,
      });
      return [];
    });

  return {
    members,
    nextLink: parsed.data["@odata.nextLink"] ?? "",
  };
}

async function getGroupChats(accessToken: string): Promise<GraphChat[]> {
  const params = new URLSearchParams({
    "$select": "id,topic,chatType,createdDateTime,lastUpdatedDateTime,webUrl",
    "$top": "50",
  });

  let url = `${API.GRAPH_BASE_URL}/me/chats?${params.toString()}`;
  const chats: GraphChat[] = [];

  while (url) {
    const res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });

    await assertGraphAuth(res);

    if (!res.ok) {
      const text = await res.text();
      logErrorTrace("Failed to load projects from Microsoft Graph", text, {
        status: res.status,
      });
      return chats;
    }

    const rawData = await res.json();
    const parsed = GraphCollectionResponseSchema(GraphChatSchema).safeParse(rawData);

    if (!parsed.success) {
      logErrorTrace("Microsoft Graph returned an unexpected projects payload", parsed.error);
      return chats;
    }

    for (const chat of parsed.data.value ?? []) {
      if (isProjectEligibleChat(chat)) {
        chats.push(chat);
      }
    }

    url = parsed.data["@odata.nextLink"] ?? "";
  }

  return chats.sort((a, b) =>
    (b.lastUpdatedDateTime ?? "").localeCompare(a.lastUpdatedDateTime ?? "")
  );
}

async function getChatMessageSnippets(
  accessToken: string,
  chatId: string
): Promise<ChatMessageSnippet[]> {
  const params = new URLSearchParams({
    "$top": String(MAX_MESSAGES_PER_CHAT),
  });
  const url = `${API.GRAPH_BASE_URL}/me/chats/${encodeURIComponent(chatId)}/messages?${params.toString()}`;

  const res = await fetchGraphWithRetry(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });

  await assertGraphAuth(res);

  if (!res.ok) {
    const text = await res.text();
    logErrorTrace("Failed to load Teams chat messages from Microsoft Graph", text, {
      chatId,
      status: res.status,
    });
    return [];
  }

  const rawData = await res.json();
  const parsed = GraphCollectionResponseSchema(GraphChatMessageSchema).safeParse(rawData);

  if (!parsed.success) {
    logErrorTrace("Microsoft Graph returned an unexpected chat messages payload", parsed.error, {
      chatId,
    });
    return [];
  }

  return (parsed.data.value ?? [])
    .map(mapMessageToSnippet)
    .filter((message): message is ChatMessageSnippet => Boolean(message))
    .reverse();
}

async function getChatMembers(
  accessToken: string,
  chatId: string
): Promise<GraphChatMember[]> {
  let url = `${API.GRAPH_BASE_URL}/me/chats/${encodeURIComponent(chatId)}/members`;
  const members: GraphChatMember[] = [];

  while (url) {
    const res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });

    await assertGraphAuth(res);

    if (!res.ok) {
      const text = await res.text();
      logErrorTrace("Failed to load Teams chat members from Microsoft Graph", text, {
        chatId,
        status: res.status,
      });
      return [];
    }

    const rawData = await res.json();
    const parsedPayload = parseChatMembersPayload(rawData, chatId);

    members.push(...parsedPayload.members);
    url = parsedPayload.nextLink;
  }

  return members;
}

async function analyzeChat(
  accessToken: string,
  chat: GraphChat
): Promise<Project | null> {
  const chatTopic = chat.topic?.trim();
  if (!chatTopic) {
    return null;
  }

  const cachedProject = await getStoredProjectInsight(chat.id, chat.lastUpdatedDateTime);
  if (cachedProject) {
    return cachedProject;
  }

  const cacheKey = getProjectAnalysisCacheKey(chat);
  const cachedAnalysis = getCachedProjectAnalysis(cacheKey);
  if (cachedAnalysis) {
    return cachedAnalysis;
  }

  const analysisPromise = analyzeChatUncached(accessToken, chat);
  return cacheProjectAnalysis(cacheKey, analysisPromise);
}

async function analyzeChatUncached(
  accessToken: string,
  chat: GraphChat
): Promise<Project | null> {
  const chatTopic = chat.topic?.trim();
  if (!chatTopic) {
    return null;
  }

  const staleCachedProject = await getLatestStoredProjectInsight(chat.id);
  const messages = await getChatMessageSnippets(accessToken, chat.id);
  const project = await analyzeChatAsProject({
    chatId: chat.id,
    chatTopic,
    createdDateTime: chat.createdDateTime,
    lastUpdatedDateTime: chat.lastUpdatedDateTime,
    webUrl: chat.webUrl,
    messages,
    participantNames: getParticipantNames([], messages),
    eligibleOwners: [],
  });

  if (!project) {
    return staleCachedProject;
  }

  const members = await getChatMembers(accessToken, chat.id);
  const projectManagerName = getProjectManagerName(members);
  const participants = labelProjectManager(
    getParticipantNames(members, messages),
    projectManagerName
  );
  const enrichedProject: Project = {
    ...project,
    participants,
  };

  if (!enrichedProject.projectOwner) {
    if (projectManagerName) {
      enrichedProject.projectOwner = `${projectManagerName} (Project Manager)`;
    }
  }

  await storeProjectInsight(enrichedProject);

  return enrichedProject;
}

export async function getProjects(accessToken: string): Promise<Project[]> {
  const chats = await getGroupChats(accessToken);
  const projects: Project[] = [];

  for (let index = 0; index < chats.length; index += PROJECT_ANALYSIS_CONCURRENCY) {
    const batch = chats.slice(index, index + PROJECT_ANALYSIS_CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(async (chat) => {
        try {
          return await analyzeChat(accessToken, chat);
        } catch (error) {
          if (error instanceof GraphAuthError) {
            throw error;
          }

          logErrorTrace("Failed to analyze Teams chat as project", error, {
            chatId: chat.id,
            chatTopic: chat.topic?.trim(),
          });
          return null;
        }
      })
    );

    for (const project of batchResults) {
      if (project) {
        projects.push(project);
      }
    }
  }

  return projects.sort((a, b) => {
    if (b.confidence !== a.confidence) {
      return b.confidence - a.confidence;
    }

    return (b.lastUpdatedDateTime ?? "").localeCompare(a.lastUpdatedDateTime ?? "");
  });
}
