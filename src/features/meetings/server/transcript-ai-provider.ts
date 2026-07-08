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
import { runLlmCallWithRetry } from "@/features/meetings/server/llm-call-utils";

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
    const completion = await runLlmCallWithRetry(
      `transcript insight JSON for ${subject}`,
      () => openai.chat.completions.create({
        model: llmEnv.LLM_MODEL_NAME,
        response_format: { type: "json_object" },
        temperature: 0.1,
        messages,
      })
    );

    const rawContent = completion.choices[0]?.message.content;
    if (!rawContent) {
      throw new Error("Summary generation returned an empty response.");
    }

    return rawContent;
  } catch (err: unknown) {
    logErrorTrace("Transcript JSON-mode generation failed; retrying without response_format", err);
    const completion = await runLlmCallWithRetry(
      `transcript insight fallback for ${subject}`,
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
    const rawContent = completion.choices[0]?.message.content;
    if (!rawContent) {
      throw new Error("Summary generation returned an empty response.");
    }
    return rawContent;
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
