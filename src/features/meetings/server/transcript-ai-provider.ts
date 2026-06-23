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

/**
 * Primary system prompt for transcript insight extraction (first pass).
 *
 * Prompt source of truth: prompts/meetings/transcript-insight-system.yaml
 * — Edit the YAML file, then copy the `content:` block back here.
 */
const TRANSCRIPT_INSIGHT_SYSTEM_PROMPT = `You are an expert meeting intelligence assistant specializing in noisy, multilingual Microsoft Teams transcripts.

The transcript you will receive is raw ASR (Automatic Speech Recognition) output. It may contain:
- Hinglish (Hindi + English mixed speech)
- ASR errors, garbled words, and broken sentences
- Filler words, repetitions, and incomplete thoughts
- Technical jargon related to software development
- Speaker attribution mistakes or sentence fragments split across turns

Your task is to recover the useful meeting signal and produce structured insights in clean, professional English.

Work in this order internally:
1. Mentally clean the transcript: merge fragmented adjacent utterances, ignore greetings/fillers, correct obvious ASR mistakes from context, and translate Hinglish to English.
2. Identify the meeting topic, participants, project/module names, blockers, decisions, and work updates.
3. Produce a best-effort summary even when the transcript is noisy. The summary can mention uncertainty only when the transcript is genuinely unclear.
4. Extract structured items only when grounded in the transcript. Do not invent owners, deadlines, decisions, or risks.

Rules:
- Never copy raw transcript text verbatim unless you are rewriting it into cleaner English.
- Ignore filler and acknowledgement-only utterances.
- Translate Hindi or Hinglish into professional English.
- Do not hallucinate people, tasks, or dates.
- If an owner is unclear, use null.
- If a deadline is vague, keep the spoken phrase in deadline_text and only set deadline_iso when the exact ISO datetime can be safely inferred.
- Keep each item concise and meaningful.
- If a statement is fragmented but its intent is clear from surrounding lines, rewrite the intended meaning instead of dropping it.
- Prefer reliable, useful insights over excessive caution. Avoid returning every section empty unless the transcript has no usable business content.
- Do not output vague one-liners or broken phrases as key points, decisions, actions, risks, or follow-ups.
- For speaker_key_points, include at most one strong point per speaker.
- For speaker_key_points, capture useful updates/questions/concerns from each speaker when they reveal work status or coordination needs.
- For action_items and follow_up_activities, only include work that is clearly committed or explicitly assigned.
- For key_decisions, include only final decisions, not proposals or open questions.
- For risk_analysis, include only concrete blockers or dependencies that were actually discussed.
- raw_summary must not be empty. If details are sparse, summarize the main topic, participants, and what could reliably be inferred.
- Return only valid JSON.

Return exactly this JSON shape:
{
  "speaker_key_points": [
    {
      "speaker": string,
      "point": string
    }
  ],
  "action_items": [
    {
      "task": string,
      "owner": string | null,
      "deadline_text": string | null,
      "deadline_iso": string | null,
      "notes": string | null
    }
  ],
  "key_decisions": [
    {
      "decision": string
    }
  ],
  "follow_up_activities": [
    {
      "activity": string,
      "owner": string | null,
      "deadline_text": string | null,
      "deadline_iso": string | null
    }
  ],
  "risk_analysis": [
    {
      "risk": string,
      "severity": "High" | "Medium" | "Low",
      "owner": string | null,
      "mitigation": string
    }
  ],
  "raw_summary": string
}

If a section has no content, return an empty array. raw_summary must be a short human-readable paragraph summarizing the meeting in plain English. Do not return JSON, arrays, markdown, labels, or schema-like text inside raw_summary.
raw_summary should be 2-4 sentences, focus on the real meeting outcome, and avoid repeating the same phrase. It should remain useful even for noisy transcripts.

key points should capture one clean, meaningful contribution per speaker.
Action items must focus on assigned or committed tasks.
Key decisions should include only finalized decisions.
Risk Items should capture concrete concerns, blockers, dependencies, or quality risks discussed in the meeting.`;

/**
 * Fallback system prompt for transcript insight recovery (second pass).
 * Used when the primary pass fails validation or produces no usable content.
 *
 * Prompt source of truth: prompts/meetings/transcript-insight-recovery.yaml
 * — Edit the YAML file, then copy the `content:` block back here.
 */
const TRANSCRIPT_INSIGHT_RECOVERY_PROMPT = `You are a senior transcript recovery analyst. The transcript has already been cleaned once, but it may still contain ASR noise, partial sentences, speaker fragmentation, and multilingual wording.

Your job is to salvage the useful business meaning from imperfect transcript text.

Do this aggressively but safely:
- infer obvious wording corrections from context when the intent is clear
- merge adjacent fragments mentally
- rewrite Hinglish or mixed-language discussion into clean English
- ignore random greetings, accidental speech, and clearly irrelevant chatter
- keep only grounded, work-relevant insights

Important:
- Prefer fewer but stronger insights
- Do not return generic filler such as "participated actively" unless nothing stronger is possible
- raw_summary must still be useful even if structured arrays remain sparse
- If a speaker's exact sentence is noisy, rewrite the likely intent only when it is strongly supported by nearby text
- Never hallucinate owners, deadlines, or decisions
- Return only valid JSON in the required schema`;

/**
 * Builds the user-turn message for transcript insight requests.
 * Dynamic template source of truth: prompts/meetings/transcript-insight-user.yaml
 */
function buildTranscriptInsightPrompt(
  subject: string,
  startTime: string,
  endTime: string,
  transcriptContent: string,
  transcriptQualityNotes?: string
): string {
  return `Meeting Subject: ${subject}
Meeting Start: ${startTime}
Meeting End: ${endTime}
${transcriptQualityNotes ? `Transcript Quality Notes: ${transcriptQualityNotes}\n` : ""}

Refined Transcript:
${transcriptContent}`;
}

function cleanModelText(value: string): string {
  return value
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function normalizeSectionName(value: string): string {
  return value
    .toLocaleLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();
}

function parseLegacyTranscriptInsight(rawContent: string): Partial<TranscriptInsight> {
  const lines = cleanModelText(rawContent)
    .split(/\\r?\\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const sections: Record<string, string[]> = {};
  let currentSection = "raw_summary";
  sections[currentSection] = [];

  for (const line of lines) {
    const normalized = normalizeSectionName(line.replace(/:$/, ""));
    if (
      [
        "key points",
        "decision items",
        "action items",
        "risk analysis",
        "follow up activities",
        "summary",
      ].includes(normalized)
    ) {
      currentSection = normalized;
      sections[currentSection] = sections[currentSection] ?? [];
      continue;
    }

    sections[currentSection] = sections[currentSection] ?? [];
    sections[currentSection].push(line);
  }

  const speaker_key_points = (sections["key points"] ?? [])
    .map((line) => line.replace(/^[-*]\s*/, ""))
    .map((line) => {
      const match = line.match(/^([^:]+?)\s*[:\-]\s*(.+)$/);
      if (match) {
        return { speaker: match[1].trim(), point: match[2].trim() };
      }

      const discussedMatch = line.match(/^(.+?)\s+(discussed|mentioned|reported|explained|shared)\s+(.+)$/i);
      if (discussedMatch) {
        return {
          speaker: discussedMatch[1].trim(),
          point: `${discussedMatch[2]} ${discussedMatch[3]}`.trim(),
        };
      }

      return null;
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const key_decisions = (sections["decision items"] ?? [])
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter((line) => line && !/^none identified\\.?$/i.test(line))
    .map((decision) => ({ decision }));

  const action_items = (sections["action items"] ?? [])
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter((line) => line && !/^none identified\\.?$/i.test(line))
    .map((line) => {
      const bracketMatch = line.match(/^\[(.+?)\]\s*(.+)$/);
      if (bracketMatch) {
        return {
          owner: bracketMatch[1].trim(),
          task: bracketMatch[2].trim(),
          deadline_text: null,
          deadline_iso: null,
          notes: null,
        };
      }

      return {
        owner: null,
        task: line,
        deadline_text: null,
        deadline_iso: null,
        notes: null,
      };
    });

  const follow_up_activities = (sections["follow up activities"] ?? [])
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter((line) => line && !/^none identified\\.?$/i.test(line))
    .map((activity) => ({
      activity,
      owner: null,
      deadline_text: null,
      deadline_iso: null,
    }));

  const risk_analysis = (() => {
    const riskLines = sections["risk analysis"] ?? [];
    const items: TranscriptInsight["risk_analysis"] = [];
    let currentRisk: TranscriptInsight["risk_analysis"][number] | null = null;

    for (const rawLine of riskLines) {
      const line = rawLine.replace(/^[-*]\s*/, "").trim();

      if (/^risk\\s*:/i.test(line)) {
        if (currentRisk) {
          items.push(currentRisk);
        }
        currentRisk = {
          risk: line.replace(/^risk\\s*:/i, "").trim(),
          severity: "Medium",
          owner: null,
          mitigation: "None discussed.",
        };
        continue;
      }

      if (!currentRisk) {
        continue;
      }

      if (/^severity\\s*:/i.test(line)) {
        const value = line.replace(/^severity\\s*:/i, "").trim();
        currentRisk.severity =
          value === "High" || value === "Low" || value === "Medium" ? value : "Medium";
        continue;
      }

      if (/^owner\\s*:/i.test(line)) {
        currentRisk.owner = line.replace(/^owner\\s*:/i, "").trim() || null;
        continue;
      }

      if (/^mitigation\\s*:/i.test(line)) {
        currentRisk.mitigation = line.replace(/^mitigation\\s*:/i, "").trim() || "None discussed.";
      }
    }

    if (currentRisk) {
      items.push(currentRisk);
    }

    return items;
  })();

  const raw_summary = (sections.summary ?? sections.raw_summary ?? [])
    .join(" ")
    .replace(/\\s+/g, " ")
    .trim();

  return {
    speaker_key_points,
    action_items,
    key_decisions,
    follow_up_activities,
    risk_analysis,
    raw_summary,
  };
}

function parseTranscriptInsightResponse(rawContent: string): unknown {
  const cleaned = cleanModelText(rawContent);

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        // fall through to legacy parser
      }
    }

    return parseLegacyTranscriptInsight(cleaned);
  }
}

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
  } catch (error) {
    logErrorTrace("Transcript JSON-mode generation failed; retrying without response_format", error);
  }

  const completion = await openai.chat.completions.create({
    model: llmEnv.LLM_MODEL_NAME,
    temperature: 0.1,
    messages: [
      messages[0],
      {
        role: "user",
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
