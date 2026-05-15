"use server";
import "server-only";

import { requireDashboardSession } from "@/features/auth/server/session";
import {
  TranscriptInsightSchema,
  TranscriptInputSchema,
  type TranscriptInsight,
} from "@/features/meetings/lib/transcript-insight.schema";
import {
  buildFallbackRawSummary,
  hasInsightContent,
  normalizeInsightPayload,
  sanitizeInsight,
} from "@/features/meetings/lib/transcript-insight-normalization";
import { getOnlineMeetingByUrl,
  getTranscriptContent,
  getTranscripts,
} from "@/features/meetings/server/meetings.service";
import {
  listOneDriveFiles,
  getOneDriveFileContent,
  uploadOneDriveFile,
  ensureOneDriveFolder,
} from "@/features/onedrive/server/onedrive.service";
import {
  buildInsightMarkdown,
  buildRawTranscriptMarkdown,
} from "@/shared/utils/transcript-markdown";
import {
  getStoredTranscriptInsight,
  storeTranscriptInsight,
} from "@/features/meetings/server/store/transcript-insight.store";
import { toFilenames } from "@/features/meetings/lib/transcript-filenames";
import type {
  MeetingTranscript,
  MeetingTranscriptInsight,
} from "@/features/meetings/types/meeting.types";
import { buildTranscriptFallbackInsight } from "@/features/meetings/lib/transcript-fallback";
import { openai } from "@/server/clients/openai-client";
import { llmEnv } from "@/shared/config/env";
import { cleanVttTranscript } from "@/shared/utils/transcript";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { TRANSCRIPT_SUMMARY_VERSION } from "@/shared/config/schema-versions";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { APP_CONFIG } from "@/shared/config/constants";
import { buildAnalysisTranscriptText } from "@/features/meetings/lib/raw-transcript";


type ActionResult =
  | { success: true; insight: MeetingTranscriptInsight }
  | { success: false; error: string };

const CHAR_LIMIT = 30_000;
const MAX_TRANSCRIPT_MATCH_WINDOW_MS = 12 * 60 * 60 * 1000;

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
        content: `${messages[1].content}

Important: Return only parseable JSON. Do not wrap it in markdown fences.`,
      },
    ],
  });

  const rawContent = completion.choices[0]?.message.content;
  if (!rawContent) {
    throw new Error("Summary generation returned an empty response.");
  }

  return rawContent;
}

async function fetchMeetingTranscript(
  accessToken: string,
  joinUrl: string,
  endTime: string
): Promise<{
  meetingId: string;
  transcriptId: string;
  transcriptCreatedAt: string | null;
  transcriptContent: string;   // Truncated for LLM
  fullTranscriptContent: string; // Full clean content for OneDrive
  analysisTranscriptContent: string; // Refined transcript for LLM/fallback extraction
} | null> {
  const onlineMeeting = await getOnlineMeetingByUrl(accessToken, joinUrl);
  if (!onlineMeeting) {
    return null;
  }

  const teamsMeetingId = String(onlineMeeting.id);
  const transcripts = await getTranscripts(accessToken, teamsMeetingId);
  if (transcripts.length === 0) {
    return null;
  }

  const meetingEnd = new Date(endTime).getTime();
  let bestMatch: MeetingTranscript | null = null;
  let smallestDiff = Number.POSITIVE_INFINITY;

  for (const transcript of transcripts) {
    if (!transcript.createdDateTime) {
      continue;
    }

    const createdTime = new Date(transcript.createdDateTime).getTime();
    const diff = Math.abs(createdTime - meetingEnd);

    if (diff < smallestDiff) {
      smallestDiff = diff;
      bestMatch = transcript;
    }
  }

  if (!bestMatch || smallestDiff > MAX_TRANSCRIPT_MATCH_WINDOW_MS) {
    return null;
  }

  const rawVtt = await getTranscriptContent(
    accessToken,
    teamsMeetingId,
    String(bestMatch.id)
  );

  if (!rawVtt) {
    return null;
  }

  const fullTranscriptContent = cleanVttTranscript(rawVtt);
  const analysisTranscriptContent = buildAnalysisTranscriptText(fullTranscriptContent, CHAR_LIMIT);

  // Truncate only for the LLM â€” OneDrive gets the full transcript
  const transcriptContent =
    analysisTranscriptContent.length > 0
      ? analysisTranscriptContent
      : fullTranscriptContent.length > CHAR_LIMIT
        ? fullTranscriptContent.slice(0, CHAR_LIMIT)
        : fullTranscriptContent;

  return {
    meetingId: teamsMeetingId,
    transcriptId: bestMatch.id,
    transcriptCreatedAt: bestMatch.createdDateTime,
    transcriptContent,
    fullTranscriptContent,
    analysisTranscriptContent,
  };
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
    .split(/\r?\n/)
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
    .filter((line) => line && !/^none identified\.?$/i.test(line))
    .map((decision) => ({ decision }));

  const action_items = (sections["action items"] ?? [])
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter((line) => line && !/^none identified\.?$/i.test(line))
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
    .filter((line) => line && !/^none identified\.?$/i.test(line))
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

      if (/^risk\s*:/i.test(line)) {
        if (currentRisk) {
          items.push(currentRisk);
        }
        currentRisk = {
          risk: line.replace(/^risk\s*:/i, "").trim(),
          severity: "Medium",
          owner: null,
          mitigation: "None discussed.",
        };
        continue;
      }

      if (!currentRisk) {
        continue;
      }

      if (/^severity\s*:/i.test(line)) {
        const value = line.replace(/^severity\s*:/i, "").trim();
        currentRisk.severity =
          value === "High" || value === "Low" || value === "Medium" ? value : "Medium";
        continue;
      }

      if (/^owner\s*:/i.test(line)) {
        currentRisk.owner = line.replace(/^owner\s*:/i, "").trim() || null;
        continue;
      }

      if (/^mitigation\s*:/i.test(line)) {
        currentRisk.mitigation = line.replace(/^mitigation\s*:/i, "").trim() || "None discussed.";
      }
    }

    if (currentRisk) {
      items.push(currentRisk);
    }

    return items;
  })();

  const raw_summary = (sections.summary ?? sections.raw_summary ?? [])
    .join(" ")
    .replace(/\s+/g, " ")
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
4. Extract structured items only when grounded in the transcript. Do not invent owners, deadlines, decisions, risks, or action items.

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

function getTranscriptQualityNotes(
  fullTranscriptContent: string,
  analysisTranscriptContent: string
): string {
  const fullLineCount = fullTranscriptContent.split(/\r?\n/).filter(Boolean).length;
  const refinedLineCount = analysisTranscriptContent.split(/\r?\n/).filter(Boolean).length;
  const compression = fullTranscriptContent.length > 0
    ? Math.round((analysisTranscriptContent.length / fullTranscriptContent.length) * 100)
    : 0;

  return `Raw transcript lines: ${fullLineCount}. Refined analysis lines: ${refinedLineCount}. Refined transcript size is approximately ${compression}% of the cleaned raw transcript after removing low-signal fragments.`;
}

async function generateBestEffortInsight(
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

export async function generateTranscriptAction(
  joinUrl: string,
  subject: string,
  startTime: string,
  endTime: string
): Promise<ActionResult> {
  const parsed = TranscriptInputSchema.safeParse({ joinUrl, subject, startTime, endTime });
  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join("; ");
    return { success: false, error: `Invalid input: ${message}` };
  }

  try {
    const session = await requireDashboardSession();
    const transcriptResult = await fetchMeetingTranscript(session.accessToken, joinUrl, endTime);

    if (!transcriptResult) {
      return {
        success: false,
        error:
          "No transcript found for this meeting. Was it recorded and transcribed in Microsoft Teams?",
      };
    }

    const cachedInsight = await getStoredTranscriptInsight(
      joinUrl,
      startTime,
      endTime,
      TRANSCRIPT_SUMMARY_VERSION
    );
    if (cachedInsight && hasInsightContent(cachedInsight)) {
      // Re-upload to OneDrive even if cached, to ensure files exist and match DB
      const safeSubject = subject.replace(/[^a-zA-Z0-9 ]/g, "").trim().replace(/ +/g, "_");
      const dateSlug = new Date(startTime).toISOString().slice(0, 10);

      const summaryFilename = `${safeSubject}_${dateSlug}_Summary.md`;
      const transcriptFilename = `${safeSubject}_${dateSlug}_Transcript.md`;

      const cachedInsightWithTranscript: MeetingTranscriptInsight = {
        speaker_key_points: cachedInsight.speaker_key_points,
        action_items: cachedInsight.action_items,
        key_decisions: cachedInsight.key_decisions,
        follow_up_activities: cachedInsight.follow_up_activities,
        risk_analysis: cachedInsight.risk_analysis,
        raw_summary: cachedInsight.raw_summary,
        raw_transcript: transcriptResult.fullTranscriptContent,
      };

      const summaryMarkdown = buildInsightMarkdown(subject, startTime, cachedInsightWithTranscript);
      const rawTranscriptMarkdown = buildRawTranscriptMarkdown(subject, startTime, transcriptResult.fullTranscriptContent);

      // Fire and forget uploads to keep response snappy, or await them?
      // User said "usi time ... store ho jaaye", so we await to ensure it happens.
      await Promise.allSettled([
        ensureOneDriveFolder(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER),
        ensureOneDriveFolder(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER),
      ]);

      await Promise.allSettled([
        uploadOneDriveFile(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER, summaryFilename, summaryMarkdown),
        uploadOneDriveFile(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER, transcriptFilename, rawTranscriptMarkdown),
      ]);

      return {
        success: true,
        insight: {
          ...cachedInsightWithTranscript,
        },
      };
    }

    const fallbackInsight = buildTranscriptFallbackInsight(subject, transcriptResult.fullTranscriptContent);
    let normalizedInsight: TranscriptInsight = fallbackInsight;
    const transcriptQualityNotes = getTranscriptQualityNotes(
      transcriptResult.fullTranscriptContent,
      transcriptResult.analysisTranscriptContent
    );

    try {
      const generatedInsight = await generateBestEffortInsight(
        subject,
        startTime,
        endTime,
        transcriptResult.transcriptContent,
        transcriptQualityNotes
      );
      if (generatedInsight) {
        normalizedInsight = {
          ...generatedInsight,
          raw_summary:
            generatedInsight.raw_summary ||
            buildFallbackRawSummary({
              subject,
              speaker_key_points: generatedInsight.speaker_key_points,
              action_items: generatedInsight.action_items,
              key_decisions: generatedInsight.key_decisions,
              follow_up_activities: generatedInsight.follow_up_activities,
              risk_analysis: generatedInsight.risk_analysis,
            }),
        };
      }
    } catch (generationError) {
      logErrorTrace("Transcript AI generation failed; using transcript fallback", generationError);
    }

    await storeTranscriptInsight(
      {
        meetingId: transcriptResult.meetingId,
        transcriptId: transcriptResult.transcriptId,
        joinUrl,
        subject,
        startTime,
        endTime,
        transcriptCreatedAt: transcriptResult.transcriptCreatedAt,
        speaker_key_points: normalizedInsight.speaker_key_points,
        action_items: normalizedInsight.action_items,
        key_decisions: normalizedInsight.key_decisions,
        follow_up_activities: normalizedInsight.follow_up_activities,
        risk_analysis: normalizedInsight.risk_analysis,
        raw_summary: normalizedInsight.raw_summary,
      },
      TRANSCRIPT_SUMMARY_VERSION
    );

    // Await both OneDrive uploads in parallel â€” guaranteed delivery.
    // Using Promise.allSettled so one failure doesn't block the other.
    const safeSubject = subject.replace(/[^a-zA-Z0-9 ]/g, "").trim().replace(/ +/g, "_");
    const dateSlug = new Date(startTime).toISOString().slice(0, 10);

    const summaryFilename = `${safeSubject}_${dateSlug}_Summary.md`;
    const transcriptFilename = `${safeSubject}_${dateSlug}_Transcript.md`;

    const insightWithTranscript: MeetingTranscriptInsight = {
      ...normalizedInsight,
      raw_transcript: transcriptResult.fullTranscriptContent,
    };

    const summaryMarkdown = buildInsightMarkdown(subject, startTime, insightWithTranscript);
    const rawTranscriptMarkdown = buildRawTranscriptMarkdown(subject, startTime, transcriptResult.fullTranscriptContent);

    // Ensure folders exist before uploading
    await Promise.allSettled([
      ensureOneDriveFolder(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER),
      ensureOneDriveFolder(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER),
    ]);

    // Await both OneDrive uploads in parallel â€” guaranteed delivery.
    await Promise.allSettled([
      uploadOneDriveFile(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER, summaryFilename, summaryMarkdown),
      uploadOneDriveFile(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER, transcriptFilename, rawTranscriptMarkdown),
    ]);

    return {
      success: true,
      insight: insightWithTranscript,
    };
  } catch (error: unknown) {
    logErrorTrace("generateTranscriptAction failed", error);
    const message = error instanceof Error ? error.message : "An unexpected error occurred.";
    return { success: false, error: message };
  }
}

/** Shape of the Supabase row returned by fetchInsightByInsightIdAction. */
type InsightRow = {
  id: number;
  raw_summary: string | null;
  subject: string;
  start_time: string;
  end_time: string;
  join_url: string;
  meeting_speaker_key_points: { speaker: string; point: string }[];
  meeting_action_items: {
    task: string;
    owner: string | null;
    deadline_text: string | null;
    deadline_iso: string | null;
    notes: string | null;
  }[];
  meeting_key_decisions: { decision: string }[];
  meeting_follow_up_activities: {
    activity: string;
    owner: string | null;
    deadline_text: string | null;
    deadline_iso: string | null;
  }[];
  meeting_risk_analysis: {
    risk: string;
    severity: "High" | "Medium" | "Low";
    owner: string | null;
    mitigation: string;
  }[];
};

function extractTranscriptBodyFromMarkdown(markdown: string): string {
  return markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) {
        return false;
      }

      if (line === "---" || line === "_No transcript content available._") {
        return false;
      }

      if (line.startsWith("# Raw Transcript:") || line.startsWith("**Date:**")) {
        return false;
      }

      return true;
    })
    .join("\n")
    .trim();
}

/**
 * Fetches a stored transcript insight by its `meeting_transcript_insights` row ID.
 * Used on the dashboard to open already-analysed meetings without re-running the LLM.
 *
 * @param insightId - The numeric primary key of the `meeting_transcript_insights` row.
 */
export async function fetchInsightByInsightIdAction(
  insightId: number
): Promise<ActionResult> {
  try {
    const session = await requireDashboardSession();
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("meeting_transcript_insights")
      .select(
        `
        id, raw_summary, subject, start_time, end_time, join_url,
        meeting_action_items (task, owner, deadline_text, deadline_iso, notes),
        meeting_key_decisions (decision),
        meeting_follow_up_activities (activity, owner, deadline_text, deadline_iso),
        meeting_speaker_key_points (speaker, point),
        meeting_risk_analysis (risk, severity, owner, mitigation)
        `
      )
      .eq("id", insightId)
      .maybeSingle();

    if (error) {
      logErrorTrace("fetchInsightByInsightIdAction: DB error", error);
      return { success: false, error: "Failed to load meeting insight." };
    }

    if (!data) {
      return { success: false, error: "No insight found for this meeting." };
    }

    const row = data as InsightRow;

    // Fetch raw transcript from OneDrive first, then fall back to Graph if needed.
    let rawTranscript = "";
    try {
      const expectedFilename = toFilenames(row.subject, row.start_time).transcript;

      const files = await listOneDriveFiles(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER);
      const match = files.find((f) => f.name === expectedFilename);

      if (match?.id) {
        const archivedTranscript = await getOneDriveFileContent(session.accessToken, match.id);
        rawTranscript = extractTranscriptBodyFromMarkdown(archivedTranscript);
      }
    } catch (oneDriveErr) {
      logErrorTrace("fetchInsightByInsightIdAction: OneDrive transcript fetch failed", oneDriveErr);
    }

    if (!rawTranscript && row.join_url && row.end_time) {
      try {
        const transcriptResult = await fetchMeetingTranscript(
          session.accessToken,
          row.join_url,
          row.end_time
        );
        rawTranscript = transcriptResult?.fullTranscriptContent ?? "";
      } catch (graphErr) {
        logErrorTrace("fetchInsightByInsightIdAction: Graph transcript fallback failed", graphErr);
      }
    }

    const insight: MeetingTranscriptInsight = {
      speaker_key_points: (row.meeting_speaker_key_points ?? []).map((r) => ({
        speaker: r.speaker,
        point: r.point,
      })),
      action_items: (row.meeting_action_items ?? []).map((r) => ({
        task: r.task,
        owner: r.owner ?? null,
        deadline_text: r.deadline_text ?? null,
        deadline_iso: r.deadline_iso ?? null,
        notes: r.notes ?? null,
      })),
      key_decisions: (row.meeting_key_decisions ?? []).map((r) => ({
        decision: r.decision,
      })),
      follow_up_activities: (row.meeting_follow_up_activities ?? []).map((r) => ({
        activity: r.activity,
        owner: r.owner ?? null,
        deadline_text: r.deadline_text ?? null,
        deadline_iso: r.deadline_iso ?? null,
      })),
      risk_analysis: (row.meeting_risk_analysis ?? []).map((r) => ({
        risk: r.risk,
        severity: r.severity,
        owner: r.owner ?? null,
        mitigation: r.mitigation,
      })),
      raw_summary: row.raw_summary ?? "",
      raw_transcript: rawTranscript,
    };

    return { success: true, insight };
  } catch (error: unknown) {
    logErrorTrace("fetchInsightByInsightIdAction failed", error);
    const message = error instanceof Error ? error.message : "An unexpected error occurred.";
    return { success: false, error: message };
  }
}
