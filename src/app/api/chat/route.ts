import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import { getEvaluationPrompts } from "@/app/actions/getPrompts";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getAuthSession } from "@/features/auth/server/session";

export const maxDuration = 30;

const cerebras = createOpenAI({
  baseURL: process.env.LLM_BASE_URL ?? "https://api.cerebras.ai/v1",
  apiKey: process.env.LLM_API_KEY ?? "",
});

export async function POST(req: Request): Promise<Response> {
  const session = await getAuthSession();
  if (!session?.user?.email) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userEmail = session.user.email;

  const { messages, sessionId } = (await req.json()) as {
    messages: { role: "user" | "assistant"; content: string }[];
    sessionId: string;
  };

  const prompts = await getEvaluationPrompts();

  const result = await streamText({
    model: cerebras(process.env.LLM_MODEL_NAME ?? "llama3.1-8b"),
    system: prompts.system_prompt,
    messages,

    async onFinish({ text }) {
      const finalMessages = [
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: "assistant", content: text },
      ];

      const supabase = createServerSupabaseClient();

      const { error } = await supabase.from("chat_sessions").upsert(
        {
          session_id: sessionId,
          ...(userEmail && { user_email: userEmail }),
          messages: finalMessages,
        },
        { onConflict: "session_id" }
      );

      if (error) {
        console.error("Supabase chat save error:", error.message);
      }
    },
  });

  return result.toTextStreamResponse();
}
