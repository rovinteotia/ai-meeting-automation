import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import { getAnalysisPrompts } from "@/app/actions/getPrompts";
import { getAuthSession } from "@/features/auth/server/session";
import type { ChatMessage, AnalysisResult } from "@/types/chat";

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

  const { sessionId, messages: frontendMessages } = (await req.json()) as {
    sessionId: string;
    messages: ChatMessage[];
  };

  if (!sessionId) {
    return Response.json({ error: "sessionId is required" }, { status: 400 });
  }

  const supabase: any = {
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }), order: () => ({ limit: () => ({}) }) }), in: () => ({}) }),
    upsert: () => ({ data: null, error: null }),
    delete: () => ({ eq: () => ({ data: null, error: null }) }),
    insert: () => ({ data: null, error: null }),
    update: () => ({ eq: () => ({ data: null, error: null }) })
  })
};

  // Check if already analyzed (cache hit)
  const { data: existing } = await supabase
    .from("chat_sessions")
    .select("messages, strengths, weaknesses")
    .eq("session_id", sessionId)
    .eq("user_email", userEmail)
    .single();

  if (
    existing &&
    existing.strengths &&
    existing.strengths.length > 0 &&
    existing.weaknesses &&
    existing.weaknesses.length > 0
  ) {
    return Response.json({
      strengths: existing.strengths,
      weaknesses: existing.weaknesses,
    });
  }

  // Use DB messages if available, fallback to frontend messages
  const chatMessages: ChatMessage[] =
    existing && existing.messages && (existing.messages as ChatMessage[]).length > 0
      ? (existing.messages as ChatMessage[])
      : frontendMessages;

  if (!chatMessages || chatMessages.length === 0) {
    return Response.json({ error: "No messages to analyze" }, { status: 400 });
  }

  const prompts = await getAnalysisPrompts();

  const result = await generateText({
    model: cerebras(process.env.LLM_MODEL_NAME ?? "llama3.1-8b"),
    system: prompts.system_prompt,
    messages: chatMessages,
  });

  // LLM kabhi kabhi extra text deta hai — JSON regex se extract karo
  const jsonMatch = result.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.error("Analysis response had no JSON:", result.text);
    return Response.json(
      { error: "Model did not return valid JSON" },
      { status: 500 }
    );
  }

  const { strengths, weaknesses } = JSON.parse(jsonMatch[0]) as AnalysisResult;

  if (!Array.isArray(strengths) || !Array.isArray(weaknesses)) {
    return Response.json(
      { error: "Invalid analysis format" },
      { status: 500 }
    );
  }

  await supabase
    .from("chat_sessions")
    .upsert(
      { session_id: sessionId, user_email: userEmail, strengths, weaknesses },
      { onConflict: "session_id" }
    );

  return Response.json({ strengths, weaknesses });
}
