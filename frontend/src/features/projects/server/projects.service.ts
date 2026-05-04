import type {
  GraphChat,
  GraphChatMessage,
  Project,
} from "@/features/projects/project.types";
import { API } from "@/config/constants";
import { logErrorTrace } from "@/lib/error-utils";
import {
  GraphChatMessageSchema,
  GraphChatSchema,
  GraphCollectionResponseSchema,
} from "@/features/projects/lib/project.schemas";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  GraphAuthError,
} from "@/server/integrations/graph";
import {
  analyzeChatAsProject,
  type ChatMessageSnippet,
} from "@/features/projects/server/project-ai.service";
import {
  getStoredProjectInsight,
  storeProjectInsight,
} from "@/features/projects/server/project-store";

// Graph API hard-caps $top at 50 for the /me/chats/{id}/messages endpoint.
// Exceeding this returns HTTP 400 "The limit of '50' for Top query has been exceeded."
const MAX_MESSAGES_PER_CHAT = 50;
const MAX_MESSAGE_CHARS = 500;
const PROJECT_ANALYSIS_CONCURRENCY = 3;

function isNamedGroupChat(chat: GraphChat): boolean {
  return chat.chatType === "group" && Boolean(chat.topic?.trim());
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

async function getGroupChats(accessToken: string): Promise<GraphChat[]> {
  const params = new URLSearchParams({
    "$select": "id,topic,chatType,createdDateTime,lastUpdatedDateTime,webUrl",
    "$top": "50",
  });

  let url = `${API.GRAPH_BASE_URL}/me/chats?${params.toString()}`;
  const chats: GraphChat[] = [];

  while (url) {
    const res = await fetchGraphWithRetry(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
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

    const data = parsed.data;

    for (const chat of data.value ?? []) {
      if (isNamedGroupChat(chat)) {
        chats.push(chat);
      }
    }

    url = data["@odata.nextLink"] ?? "";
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

  const url = `${API.GRAPH_BASE_URL}/me/chats/${encodeURIComponent(
    chatId
  )}/messages?${params.toString()}`;

  const res = await fetchGraphWithRetry(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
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

export async function getProjects(accessToken: string): Promise<Project[]> {
  const chats = await getGroupChats(accessToken);
  const projects: Project[] = [];

  for (let index = 0; index < chats.length; index += PROJECT_ANALYSIS_CONCURRENCY) {
    const batch = chats.slice(index, index + PROJECT_ANALYSIS_CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(async (chat) => {
        const chatTopic = chat.topic?.trim();
        if (!chatTopic) {
          return null;
        }

        try {
          const cachedProject = getStoredProjectInsight(chat.id, chat.lastUpdatedDateTime);
          if (cachedProject) {
            return cachedProject;
          }

          const messages = await getChatMessageSnippets(accessToken, chat.id);
          const project = await analyzeChatAsProject({
            chatId: chat.id,
            chatTopic,
            createdDateTime: chat.createdDateTime,
            lastUpdatedDateTime: chat.lastUpdatedDateTime,
            webUrl: chat.webUrl,
            messages,
          });

          if (project) {
            storeProjectInsight(project);
          }

          return project;
        } catch (error) {
          if (error instanceof GraphAuthError) {
            throw error;
          }

          logErrorTrace("Failed to analyze Teams chat as project", error, {
            chatId: chat.id,
            chatTopic,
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
