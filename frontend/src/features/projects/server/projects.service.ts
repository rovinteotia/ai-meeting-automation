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
  getStoredProjectInsight,
  storeProjectInsight,
} from "@/features/projects/server/project-store";
import { logErrorTrace } from "@/lib/error-utils";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  GraphAuthError,
} from "@/server/integrations/graph";

const MAX_MESSAGES_PER_CHAT = 50;
const MAX_MESSAGE_CHARS = 500;
const PROJECT_ANALYSIS_CONCURRENCY = 3;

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
    ...new Set(members.map((member) => member.displayName?.trim()).filter(Boolean)),
  ];

  if (memberNames.length > 0) {
    return memberNames;
  }

  return [...new Set(messages.map((message) => message.author.trim()).filter(Boolean))];
}

function getEligibleOwnerNames(members: GraphChatMember[]): string[] {
  return [
    ...new Set(
      members
        .filter((member) =>
          (member.roles ?? []).some((role) => {
            const normalizedRole = role.trim().toLocaleLowerCase();
            return (
              normalizedRole.includes("owner") ||
              normalizedRole.includes("organizer") ||
              normalizedRole.includes("admin")
            );
          })
        )
        .map((member) => member.displayName?.trim())
        .filter(Boolean)
    ),
  ];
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

  const cachedProject = getStoredProjectInsight(chat.id, chat.lastUpdatedDateTime);
  if (cachedProject) {
    return cachedProject;
  }

  const [messages, members] = await Promise.all([
    getChatMessageSnippets(accessToken, chat.id),
    getChatMembers(accessToken, chat.id),
  ]);

  const project = await analyzeChatAsProject({
    chatId: chat.id,
    chatTopic,
    createdDateTime: chat.createdDateTime,
    lastUpdatedDateTime: chat.lastUpdatedDateTime,
    webUrl: chat.webUrl,
    messages,
    participantNames: getParticipantNames(members, messages),
    eligibleOwners: getEligibleOwnerNames(members),
  });

  if (project) {
    storeProjectInsight(project);
  }

  return project;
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
