import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import { getCourseSuggestionPrompt } from "@/app/actions/getPrompts";
import { getAuthSession } from "@/features/auth/server/session";
import type { CourseSuggestion } from "@/types/development-plan";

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

  const { strengths, weaknesses, skills } = (await req.json()) as {
    strengths: string[];
    weaknesses: string[];
    skills: string[];
  };

  if (!strengths || !weaknesses || !skills || strengths.length === 0 || weaknesses.length === 0) {
    return Response.json({ error: "Strengths, weaknesses, and skills are required" }, { status: 400 });
  }

  const prompts = await getCourseSuggestionPrompt();

  const userMessage = `My strengths are: ${strengths.join(", ")}. My weaknesses are: ${weaknesses.join(", ")}. My top skills are: ${skills.join(", ")}. Please suggest 3-5 unique and varied courses for me to improve. Make sure to provide different recommendations than usual to give me a wide variety of options. (Request ID: ${Math.random().toString(36).substring(7)})`;

  try {
    const result = await generateText({
      model: cerebras(process.env.LLM_MODEL_NAME ?? "llama3.1-8b"),
      system: prompts.system_prompt,
      messages: [{ role: "user", content: userMessage }],
      temperature: 0.9,
    });

    const jsonMatch = result.text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.error("Course suggestion response had no JSON array:", result.text);
      return Response.json(
        { error: "Model did not return valid JSON" },
        { status: 500 }
      );
    }

    const courses = JSON.parse(jsonMatch[0]) as CourseSuggestion[];
    return Response.json({ courses });
  } catch (error) {
    console.error("Course suggestion failed:", error);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
