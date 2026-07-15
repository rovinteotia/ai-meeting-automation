import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import { getEvaluationPrompts } from "@/app/actions/getPrompts";

import { getAuthSession } from "@/features/auth/server/session";

export const maxDuration = 30;

const cerebras = createOpenAI({
  baseURL: process.env.LLM_BASE_URL ?? "https://api.cerebras.ai/v1",
  apiKey: process.env.LLM_API_KEY ?? "",
});

interface ChatMessagePart {
  type: string;
  text?: string;
}

function sanitizeMessages(
  messages: { role: string; content: string | ChatMessagePart[]; attachments?: unknown }[]
): { role: "user" | "assistant"; content: string }[] {
  return messages.map((m) => {
    const { attachments: _a, content, ...rest } = m;
    const role = (rest.role === "assistant" ? "assistant" : "user") as "user" | "assistant";

    if (typeof content === "string") {
      return { role, content };
    }
    if (Array.isArray(content)) {
      const textParts = content
        .filter((p) => p.type === "text" && p.text)
        .map((p) => p.text);
      return { role, content: textParts.join("\n") || "" };
    }
    return { role, content: "" };
  });
}

export async function POST(req: Request): Promise<Response> {
  const session = await getAuthSession();
  if (!session?.user?.email) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { messages: rawMessages, sessionId } = (await req.json()) as {
    messages: { role: string; content: string | ChatMessagePart[]; attachments?: unknown }[];
    sessionId: string;
  };

  const messages = sanitizeMessages(rawMessages);

  const prompts = await getEvaluationPrompts();

  const result = await streamText({
    model: cerebras(process.env.LLM_MODEL_NAME ?? "llama3.1-8b"),
    system: prompts.system_prompt,
    messages,
  });

  return result.toTextStreamResponse();
}
