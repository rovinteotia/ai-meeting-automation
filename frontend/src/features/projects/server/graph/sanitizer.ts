import type { GraphChatMessage } from "@/features/projects/types/project.types";
import "server-only";
import type { ChatMessageSnippet } from "@/features/projects/server/ai/service";

// ---------------------------------------------------------------------------
// Message sanitization
// ---------------------------------------------------------------------------

const MAX_MESSAGE_CHARS = 500;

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
  if (!content) return "";
  return decodeHtmlEntities(
    content
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  ).slice(0, MAX_MESSAGE_CHARS);
}

export function mapMessageToSnippet(message: GraphChatMessage): ChatMessageSnippet | null {
  const content = sanitizeMessageContent(message.body?.content);
  if (!content) return null;
  return {
    author: message.from?.user?.displayName?.trim() || "Unknown participant",
    createdDateTime: message.createdDateTime,
    content,
  };
}

