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
  TRANSCRIPT_INSIGHT_SYSTEM_PROMPT,
  TRANSCRIPT_INSIGHT_RECOVERY_PROMPT,
  buildTranscriptInsightPrompt,
} from "@/features/meetings/server/transcript-ai-prompts";
import { parseTranscriptInsightResponse } from "@/features/meetings/server/transcript-ai-parser";

async function requestTranscriptInsightFromModel(
  systemPrompt: string,
  subject: string,
  startTime: string,
  endTime: string,
  transcriptContent: string,
  transcriptQualityNotes?: string
): Promise<string> {
  const messages = [
    { role: "system" as const, content: systemPrompt },
    {
      role: "user" as const,
      content: buildTranscriptInsightPrompt(
        subject,
        startTime,
        endTime,
        transcriptContent,
        transcriptQualityNotes
      ),
    },
  ];

  try {
    const completion = await openai.chat.completions.create({
      model: llmEnv.LLM_MODEL_NAME,
      response_format: { type: "json_object" },
      temperature: 0.1,
      messages,
    });

    const rawContent = completion.choices[0]?.message.content;
    if (!rawContent) {
      throw new Error("Summary generation returned an empty response.");
    }

    return rawContent;
  } catch (err: unknown) {
    const error = err as { status?: number; message?: string };
    if (error?.status === 429 || error?.message?.includes("429")) {
      logErrorTrace("Rate limit hit (429). Waiting 30 seconds before retrying...", error);
      await new Promise(resolve => setTimeout(resolve, 30000));
      
      try {
        const retryCompletion = await openai.chat.completions.create({
          model: llmEnv.LLM_MODEL_NAME,
          response_format: { type: "json_object" },
          temperature: 0.1,
          messages,
        });
        const rawContent = retryCompletion.choices[0]?.message.content ?? "";
        if (!rawContent) throw new Error("Summary generation returned an empty response on retry.");
        return rawContent;
      } catch (retryError) {
        logErrorTrace("Transcript JSON-mode generation failed again after 30s wait", retryError);
        throw retryError;
      }
    } else {
      logErrorTrace("Transcript JSON-mode generation failed; retrying without response_format", error);
      const completion = await openai.chat.completions.create({
        model: llmEnv.LLM_MODEL_NAME,
        temperature: 0.1,
        messages: [
          messages[0],
          {
            role: "user" as const,
            content: `${messages[1].content}\n\nImportant: Return only parseable JSON. Do not wrap it in markdown fences.`,
          },
        ],
      });
      const rawContent = completion.choices[0]?.message.content;
      if (!rawContent) {
        throw new Error("Summary generation returned an empty response.");
      }
      return rawContent;
    }
  }
}

export async function generateBestEffortInsight(
  subject: string,
  startTime: string,
  endTime: string,
  transcriptContent: string,
  transcriptQualityNotes: string
): Promise<TranscriptInsight | null> {
  const rawContent = await requestTranscriptInsightFromModel(
    TRANSCRIPT_INSIGHT_SYSTEM_PROMPT,
    subject,
    startTime,
    endTime,
    transcriptContent,
    transcriptQualityNotes
  );

  const primaryInsight = TranscriptInsightSchema.safeParse(
    normalizeInsightPayload(parseTranscriptInsightResponse(rawContent))
  );

  if (primaryInsight.success) {
    const sanitizedPrimaryInsight = sanitizeInsight(primaryInsight.data);
    if (hasInsightContent(sanitizedPrimaryInsight)) {
      return sanitizedPrimaryInsight;
    }
  } else {
    logErrorTrace("Transcript insight validation failed on primary pass", primaryInsight.error);
  }

  const recoveryContent = await requestTranscriptInsightFromModel(
    TRANSCRIPT_INSIGHT_RECOVERY_PROMPT,
    subject,
    startTime,
    endTime,
    transcriptContent,
    transcriptQualityNotes
  );

  const recoveryInsight = TranscriptInsightSchema.safeParse(
    normalizeInsightPayload(parseTranscriptInsightResponse(recoveryContent))
  );

  if (!recoveryInsight.success) {
    logErrorTrace("Transcript insight validation failed on recovery pass", recoveryInsight.error);
    return null;
  }

  const sanitizedRecoveryInsight = sanitizeInsight(recoveryInsight.data);
  return hasInsightContent(sanitizedRecoveryInsight) ? sanitizedRecoveryInsight : null;
}

export async function generateMultiTranscriptInsight(
  period: string,
  aggregatedInsightsText: string
): Promise<TranscriptInsight | null> {
  const { getTranscriptAggregationSystemPrompt, buildMultiTranscriptPrompt } = await import("./transcript-ai-prompts");
  
  const messages = [
    { role: "system" as const, content: getTranscriptAggregationSystemPrompt(period) },
    {
      role: "user" as const,
      content: buildMultiTranscriptPrompt(period, aggregatedInsightsText),
    },
  ];

  let rawContent: string;
  try {
    const completion = await openai.chat.completions.create({
      model: llmEnv.LLM_MODEL_NAME,
      response_format: { type: "json_object" },
      temperature: 0.1,
      messages,
    });

    rawContent = completion.choices[0]?.message.content ?? "";
    if (!rawContent) {
      throw new Error("Summary generation returned an empty response.");
    }
  } catch (err: unknown) {
    const error = err as { status?: number; message?: string };
    if (error?.status === 429 || error?.message?.includes("429")) {
      logErrorTrace("Rate limit hit (429). Waiting 30 seconds before retrying...", error);
      await new Promise(resolve => setTimeout(resolve, 30000));
      
      try {
        const retryCompletion = await openai.chat.completions.create({
          model: llmEnv.LLM_MODEL_NAME,
          response_format: { type: "json_object" },
          temperature: 0.1,
          messages,
        });
        rawContent = retryCompletion.choices[0]?.message.content ?? "";
        if (!rawContent) throw new Error("Summary generation returned an empty response on retry.");
      } catch (retryError) {
        logErrorTrace("Transcript Aggregation failed again after 30s wait", retryError);
        throw retryError;
      }
    } else {
      logErrorTrace("Transcript Aggregation JSON-mode generation failed; retrying without response_format", error);
      const completion = await openai.chat.completions.create({
        model: llmEnv.LLM_MODEL_NAME,
        temperature: 0.1,
        messages: [
          messages[0],
          {
            role: "user" as const,
            content: `${messages[1].content}\n\nImportant: Return only parseable JSON. Do not wrap it in markdown fences.`,
          },
        ],
      });
      rawContent = completion.choices[0]?.message.content ?? "";
      if (!rawContent) {
        throw new Error("Summary generation returned an empty response.");
      }
    }
  }

  const primaryInsight = TranscriptInsightSchema.safeParse(
    normalizeInsightPayload(parseTranscriptInsightResponse(rawContent))
  );

  if (primaryInsight.success) {
    const sanitizedPrimaryInsight = sanitizeInsight(primaryInsight.data);
    if (hasInsightContent(sanitizedPrimaryInsight)) {
      return sanitizedPrimaryInsight;
    }
  } else {
    logErrorTrace("Multi-transcript insight validation failed", primaryInsight.error);
  }

  return null;
}
