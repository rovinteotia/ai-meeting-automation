import "server-only";

import { openai } from "@/server/clients/openai-client";
import { llmEnv } from "@/shared/config/env";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  TranscriptInsightSchema,
  type TranscriptInsight,
} from "@/features/meetings/lib/transcript-insight-schema";
import {
  hasInsightContent,
  normalizeInsightPayload,
  sanitizeInsight,
} from "@/features/meetings/lib/transcript-insight-normalization";
import {
  buildMultiTranscriptPrompt,
  getTranscriptAggregationSystemPrompt,
} from "@/features/meetings/server/transcript-ai-prompts";
import { parseTranscriptInsightResponse } from "@/features/meetings/server/transcript-ai-parser";
import { runLlmCallWithRetry } from "@/features/meetings/server/llm-call-utils";

async function requestAggregationCompletion(messages: Array<{ role: "system" | "user"; content: string }>): Promise<string> {
  try {
    const completion = await runLlmCallWithRetry(
      "weekly transcript aggregation JSON",
      () => openai.chat.completions.create({
        model: llmEnv.LLM_MODEL_NAME,
        response_format: { type: "json_object" },
        temperature: 0.1,
        messages,
      })
    );

    const rawContent = completion.choices[0]?.message.content ?? "";
    if (!rawContent) throw new Error("Summary generation returned an empty response.");
    return rawContent;
  } catch (error: unknown) {
    logErrorTrace("Transcript aggregation JSON-mode generation failed; retrying without response_format", error);
    const fallbackCompletion = await runLlmCallWithRetry(
      "weekly transcript aggregation fallback",
      () => openai.chat.completions.create({
        model: llmEnv.LLM_MODEL_NAME,
        temperature: 0.1,
        messages: [
          messages[0],
          {
            role: "user" as const,
            content: `${messages[1].content}\n\nImportant: Return only parseable JSON. Do not wrap it in markdown fences.`,
          },
        ],
      })
    );
    const fallbackContent = fallbackCompletion.choices[0]?.message.content ?? "";
    if (!fallbackContent) throw new Error("Summary generation returned an empty response.");
    return fallbackContent;
  }
}

export async function generateMultiTranscriptInsight(
  period: string,
  aggregatedInsightsText: string,
  systemPrompt?: string
): Promise<TranscriptInsight | null> {
  const messages = [
    { role: "system" as const, content: systemPrompt ?? getTranscriptAggregationSystemPrompt(period) },
    { role: "user" as const, content: buildMultiTranscriptPrompt(period, aggregatedInsightsText) },
  ];

  const rawContent = await requestAggregationCompletion(messages);
  const parsedInsight = TranscriptInsightSchema.safeParse(
    normalizeInsightPayload(parseTranscriptInsightResponse(rawContent))
  );

  if (!parsedInsight.success) {
    logErrorTrace("Multi-transcript insight validation failed", parsedInsight.error);
    return null;
  }

  const sanitizedInsight = sanitizeInsight(parsedInsight.data);
  return hasInsightContent(sanitizedInsight) ? sanitizedInsight : null;
}
