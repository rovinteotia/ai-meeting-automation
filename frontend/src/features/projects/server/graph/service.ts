import "server-only";

import { z } from "zod";
import type {
  GraphChat,
  GraphChatMember,
} from "@/features/projects/types/project-types";
import { API } from "@/shared/config/constants";
import {
  GraphChatMemberSchema,
  GraphChatMessageSchema,
  GraphChatSchema,
  GraphCollectionResponseSchema,
} from "@/features/projects/lib/project.schemas";
import type { ChatMessageSnippet } from "@/features/projects/server/ai/service";
import { mapMessageToSnippet } from "@/features/projects/server/graph/sanitizer";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
} from "@/server/clients/graph-client";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MAX_MESSAGES_PER_CHAT = 50;

// ---------------------------------------------------------------------------
// Eligibility filter
// ---------------------------------------------------------------------------

function isProjectEligibleChat(chat: GraphChat): boolean {
  return (
    (chat.chatType === "group" || chat.chatType === "meeting") &&
    Boolean(chat.topic?.trim())
  );
}

// ---------------------------------------------------------------------------
// Graph API parsers
// ---------------------------------------------------------------------------

function parseChatMembersPayload(
  rawData: unknown,
  chatId: string
): { members: GraphChatMember[]; nextLink: string } {
  const parsed = z
    .object({
      value: z.array(z.unknown()).optional(),
      "@odata.nextLink": z.string().optional(),
    })
    .safeParse(rawData);

  if (!parsed.success) {
    logErrorTrace("Microsoft Graph returned an unexpected chat members payload shape", parsed.error, { chatId });
    return { members: [], nextLink: "" };
  }

  const members = (parsed.data.value ?? [])
    .map((item) => GraphChatMemberSchema.safeParse(item))
    .flatMap((result) => {
      if (result.success) return [result.data];
      logErrorTrace("Microsoft Graph returned an invalid chat member entry", result.error, { chatId });
      return [];
    });

  return { members, nextLink: parsed.data["@odata.nextLink"] ?? "" };
}

// ---------------------------------------------------------------------------
// Graph API fetchers
// ---------------------------------------------------------------------------

export async function getGroupChats(accessToken: string): Promise<GraphChat[]> {
  const params = new URLSearchParams({
    $select: "id,topic,chatType,createdDateTime,lastUpdatedDateTime,webUrl",
    $top: "50",
  });

  let url = `${API.GRAPH_BASE_URL}/me/chats?${params.toString()}`;
  const chats: GraphChat[] = [];
  let pageCount = 0;
  const MAX_PAGES = 2;

  while (url && pageCount < MAX_PAGES) {
    pageCount++;
    const res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });

    await assertGraphAuth(res);

    if (!res.ok) {
      const text = await res.text();
      logErrorTrace("Failed to load projects from Microsoft Graph", text, { status: res.status });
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

export async function getChatById(
  accessToken: string,
  chatId: string
): Promise<GraphChat | null> {
  const params = new URLSearchParams({
    $select: "id,topic,chatType,createdDateTime,lastUpdatedDateTime,webUrl",
  });
  const url = `${API.GRAPH_BASE_URL}/me/chats/${encodeURIComponent(chatId)}?${params.toString()}`;

  const res = await fetchGraphWithRetry(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });

  await assertGraphAuth(res);

  if (res.status === 404) {
    return null;
  }

  if (!res.ok) {
    const text = await res.text();
    logErrorTrace("Failed to load a Teams chat from Microsoft Graph", text, {
      chatId,
      status: res.status,
    });
    return null;
  }

  const rawData = await res.json();
  const parsed = GraphChatSchema.safeParse(rawData);

  if (!parsed.success) {
    logErrorTrace("Microsoft Graph returned an unexpected project details payload", parsed.error, {
      chatId,
    });
    return null;
  }

  return isProjectEligibleChat(parsed.data) ? parsed.data : null;
}

export async function getChatMessageSnippets(
  accessToken: string,
  chatId: string
): Promise<ChatMessageSnippet[]> {
  const params = new URLSearchParams({ $top: String(MAX_MESSAGES_PER_CHAT) });
  const url = `${API.GRAPH_BASE_URL}/me/chats/${encodeURIComponent(chatId)}/messages?${params}`;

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
    logErrorTrace("Microsoft Graph returned an unexpected chat messages payload", parsed.error, { chatId });
    return [];
  }

  return (parsed.data.value ?? [])
    .map(mapMessageToSnippet)
    .filter((m): m is ChatMessageSnippet => Boolean(m))
    .reverse();
}

export async function getChatMembers(accessToken: string, chatId: string): Promise<GraphChatMember[]> {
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
    const { members: batch, nextLink } = parseChatMembersPayload(rawData, chatId);
    members.push(...batch);
    url = nextLink;
  }

  return members;
}

