import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import { FEED_ANALYSIS_SYSTEM_PROMPT } from "@/lib/prompts/feedAnalysisPrompt";

const cerebras = createOpenAI({
  baseURL: process.env.LLM_BASE_URL ?? "https://api.cerebras.ai/v1",
  apiKey: process.env.LLM_API_KEY ?? "",
});

export interface FeedAnalysisResult {
  summary: string | null;
  skills: string[];
  reviewer: string;
  ai_score: number;
  is_trending: boolean;
  trending_reason?: string;
}

interface AnalyzeFeedInput {
  title: string;
  company: string;
  url: string;
  contentSnippet?: string | null;
  publishedAt?: Date | string | null;
}

export async function analyzeFeedArticle(
  input: AnalyzeFeedInput
): Promise<FeedAnalysisResult> {
  const fallback: FeedAnalysisResult = {
    summary: null,
    skills: ["Engineering"],
    reviewer: "Engineers",
    ai_score: 50,
    is_trending: false,
  };

  if (!process.env.LLM_API_KEY) {
    return fallback;
  }

  const publishedLabel = input.publishedAt
    ? new Date(input.publishedAt).toISOString().split("T")[0]
    : "unknown";

  const userMessage = [
    `Title: ${input.title}`,
    `Company: ${input.company}`,
    `URL: ${input.url}`,
    `Published: ${publishedLabel}`,
    input.contentSnippet
      ? `Content snippet: ${input.contentSnippet.slice(0, 1200)}`
      : "Content snippet: not available",
  ].join("\n");

  try {
    const result = await generateText({
      model: cerebras(process.env.LLM_MODEL_NAME ?? "llama3.1-8b"),
      system: FEED_ANALYSIS_SYSTEM_PROMPT,
      prompt: userMessage,
    });

    const jsonMatch = result.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return fallback;
    }

    const parsed = JSON.parse(jsonMatch[0]) as FeedAnalysisResult;
    const aiScore = Math.min(100, Math.max(0, Math.round(Number(parsed.ai_score) || 0)));

    const isTrending =
      aiScore >= 72 &&
      (Boolean(parsed.is_trending) || aiScore >= 78);

    return {
      summary: parsed.summary ?? null,
      skills: Array.isArray(parsed.skills) && parsed.skills.length > 0
        ? parsed.skills
        : fallback.skills,
      reviewer: parsed.reviewer || fallback.reviewer,
      ai_score: aiScore,
      is_trending: isTrending,
      trending_reason: parsed.trending_reason,
    };
  } catch (error) {
    console.error("Feed AI analysis failed:", error);
    return fallback;
  }
}
