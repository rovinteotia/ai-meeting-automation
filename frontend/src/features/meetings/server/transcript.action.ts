"use server";

import { z } from "zod";
import { requireDashboardSession } from "@/features/auth/server/session";
import {
  TranscriptInsightSchema,
  type TranscriptInsight,
} from "@/features/meetings/lib/transcript-insight.schema";
import { getOnlineMeetingByUrl,
  getTranscriptContent,
  getTranscripts,
  uploadTranscriptToOneDrive,
} from "@/features/meetings/server/meetings.service";
import {
  listOneDriveFiles,
  getOneDriveFileContent,
} from "@/features/onedrive/server/onedrive.service";
import {
  getStoredTranscriptInsight,
  storeTranscriptInsight,
} from "@/features/meetings/server/transcript-insight.store";
import type { MeetingTranscriptInsight } from "@/features/meetings/meeting.types";
import { openai } from "@/server/clients/openai-client";
import { llmEnv } from "@/shared/config/env";
import { cleanVttTranscript } from "@/shared/utils/transcript";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { TRANSCRIPT_SUMMARY_VERSION } from "@/config/schema-versions";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { APP_CONFIG } from "@/config/constants";

const TranscriptInputSchema = z.object({
  joinUrl: z.string().url("joinUrl must be a valid URL"),
  subject: z.string().min(1, "Meeting subject cannot be empty"),
  startTime: z.string().datetime("startTime must be a valid ISO 8601 datetime"),
  endTime: z.string().datetime("endTime must be a valid ISO 8601 datetime"),
});

type ActionResult =
  | { success: true; insight: MeetingTranscriptInsight }
  | { success: false; error: string };

const CHAR_LIMIT = 30_000;
const MAX_TRANSCRIPT_MATCH_WINDOW_MS = 12 * 60 * 60 * 1000;

const MAX_SPEAKER_KEY_POINTS = 8;
const MAX_ACTION_ITEMS = 6;
const MAX_DECISIONS = 5;
const MAX_FOLLOW_UPS = 5;
const MAX_RISKS = 5;

function coerceString(value: unknown): string | undefined {
  return typeof value === "string" ? value.trim() : undefined;
}

function tryParseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function extractSummaryText(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  const parsed = tryParseJson(trimmed);
  if (parsed && typeof parsed === "object") {
    const candidate = parsed as Record<string, unknown>;
    const nestedSummary =
      coerceString(candidate.raw_summary) ??
      coerceString(candidate.summary) ??
      coerceString(candidate.overview) ??
      "";
    if (nestedSummary) {
      return nestedSummary;
    }

    return "";
  }

  return trimmed.replace(/\s+/g, " ").trim();
}

function normalizeText(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .trim();
}

function normalizeForComparison(value: string): string {
  return normalizeText(value)
    .toLocaleLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function looksLowSignal(value: string): boolean {
  const text = normalizeForComparison(value);
  if (!text) {
    return true;
  }

  const words = text.split(" ").filter(Boolean);
  if (words.length < 4) {
    return true;
  }

  if (value.includes("?")) {
    return true;
  }

  const bannedFragments = [
    "any concern here",
    "someone will pick it up",
    "it make it",
    "for yourself dto",
    "revert to correct",
    "required process ko to bypass",
    "vendor not added to the meeting",
    "actually vendor not identified",
    "test only",
  ];

  return bannedFragments.some((fragment) => text.includes(fragment));
}

function looksLikeMeaningfulSummary(value: string): boolean {
  const text = normalizeForComparison(value);
  if (!text) {
    return false;
  }

  const words = text.split(" ").filter(Boolean);
  if (words.length < 12) {
    return false;
  }

  if (looksLowSignal(value)) {
    return false;
  }

  const repeatedPhrases = [
    "vendor not identified",
    "test it out on local",
    "create an api for stored procedures",
  ];
  const repeatedMatches = repeatedPhrases.filter((phrase) => text.includes(phrase)).length;
  return repeatedMatches < 3;
}

function cleanOwner(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const cleaned = normalizeText(value);
  if (!cleaned) {
    return null;
  }

  if (cleaned.includes(",") || /\band\b/i.test(cleaned)) {
    return null;
  }

  const words = cleaned.split(" ").filter(Boolean);
  if (words.length === 0 || words.length > 3) {
    return null;
  }

  return cleaned;
}

function cleanOptionalText(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const cleaned = normalizeText(value);
  return cleaned && !looksLowSignal(cleaned) ? cleaned : null;
}

function dedupeByText<T>(items: T[], getText: (item: T) => string, limit: number): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const item of items) {
    const key = normalizeForComparison(getText(item));
    if (!key || seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(item);
    if (result.length >= limit) {
      break;
    }
  }

  return result;
}

function buildStructuredSummary(payload: {
  speaker_key_points: TranscriptInsight["speaker_key_points"];
  action_items: TranscriptInsight["action_items"];
  key_decisions: TranscriptInsight["key_decisions"];
  risk_analysis: TranscriptInsight["risk_analysis"];
}): string {
  const parts: string[] = [];

  const topPoint = payload.speaker_key_points[0]?.point;
  if (topPoint) {
    parts.push(topPoint);
  }

  const topDecision = payload.key_decisions[0]?.decision;
  if (topDecision) {
    parts.push(`The team aligned on ${topDecision.charAt(0).toLowerCase()}${topDecision.slice(1)}`);
  }

  const topAction = payload.action_items[0]?.task;
  if (topAction) {
    parts.push(`Next, ${topAction.charAt(0).toLowerCase()}${topAction.slice(1)}`);
  }

  const topRisk = payload.risk_analysis[0]?.risk;
  if (topRisk) {
    parts.push(`A key risk remains around ${topRisk.charAt(0).toLowerCase()}${topRisk.slice(1)}`);
  }

  return dedupeByText(parts, (item) => item, 3).join(". ").trim() + (parts.length ? "." : "");
}

function sanitizeInsight(payload: TranscriptInsight): TranscriptInsight {
  const speakerMap = new Map<string, TranscriptInsight["speaker_key_points"][number]>();
  for (const item of payload.speaker_key_points) {
    const speaker = normalizeText(item.speaker);
    const point = normalizeText(item.point);
    if (!speaker || !point || looksLowSignal(point)) {
      continue;
    }

    const key = normalizeForComparison(speaker);
    if (!speakerMap.has(key)) {
      speakerMap.set(key, { speaker, point });
    }
  }

  const speaker_key_points = Array.from(speakerMap.values()).slice(0, MAX_SPEAKER_KEY_POINTS);

  const action_items = dedupeByText(
    payload.action_items
      .map((item) => ({
        task: normalizeText(item.task),
        owner: cleanOwner(item.owner),
        deadline_text: item.deadline_text ? normalizeText(item.deadline_text) : null,
        deadline_iso: item.deadline_iso ?? null,
        notes: cleanOptionalText(item.notes),
      }))
      .filter((item) => item.task && !looksLowSignal(item.task)),
    (item) => item.task,
    MAX_ACTION_ITEMS
  );

  const key_decisions = dedupeByText(
    payload.key_decisions
      .map((item) => ({ decision: normalizeText(item.decision) }))
      .filter((item) => item.decision && !looksLowSignal(item.decision)),
    (item) => item.decision,
    MAX_DECISIONS
  );

  const follow_up_activities = dedupeByText(
    payload.follow_up_activities
      .map((item) => ({
        activity: normalizeText(item.activity),
        owner: cleanOwner(item.owner),
        deadline_text: item.deadline_text ? normalizeText(item.deadline_text) : null,
        deadline_iso: item.deadline_iso ?? null,
      }))
      .filter((item) => item.activity && !looksLowSignal(item.activity)),
    (item) => item.activity,
    MAX_FOLLOW_UPS
  );

  const risk_analysis = dedupeByText(
    payload.risk_analysis
      .map((item) => ({
        risk: normalizeText(item.risk),
        severity: item.severity,
        owner: cleanOwner(item.owner),
        mitigation: normalizeText(item.mitigation),
      }))
      .filter(
        (item) =>
          item.risk &&
          item.mitigation &&
          !looksLowSignal(item.risk) &&
          !looksLowSignal(item.mitigation)
      ),
    (item) => item.risk,
    MAX_RISKS
  );

  const candidateSummary = normalizeText(payload.raw_summary);
  const raw_summary = looksLikeMeaningfulSummary(candidateSummary)
    ? candidateSummary
    : buildStructuredSummary({
        speaker_key_points,
        action_items,
        key_decisions,
        risk_analysis,
      });

  return {
    speaker_key_points,
    action_items,
    key_decisions,
    follow_up_activities,
    risk_analysis,
    raw_summary,
  };
}

function buildFallbackRawSummary(payload: {
  subject: string;
  speaker_key_points: TranscriptInsight["speaker_key_points"];
  action_items: TranscriptInsight["action_items"];
  key_decisions: TranscriptInsight["key_decisions"];
  follow_up_activities: TranscriptInsight["follow_up_activities"];
  risk_analysis: TranscriptInsight["risk_analysis"];
}): string {
  const summaryParts: string[] = [];

  if (payload.speaker_key_points.length > 0) {
    summaryParts.push(`${payload.speaker_key_points.length} speaker update(s) were captured.`);
  }

  if (payload.action_items.length > 0) {
    summaryParts.push(`${payload.action_items.length} action item(s) were identified.`);
  }

  if (payload.key_decisions.length > 0) {
    summaryParts.push(`${payload.key_decisions.length} key decision(s) were captured.`);
  }

  if (payload.follow_up_activities.length > 0) {
    summaryParts.push(
      `${payload.follow_up_activities.length} follow-up activit${payload.follow_up_activities.length === 1 ? "y was" : "ies were"} noted.`
    );
  }

  if (payload.risk_analysis.length > 0) {
    summaryParts.push(`${payload.risk_analysis.length} risk item(s) were highlighted.`);
  }

  const structuredSummary = buildStructuredSummary({
    speaker_key_points: payload.speaker_key_points,
    action_items: payload.action_items,
    key_decisions: payload.key_decisions,
    risk_analysis: payload.risk_analysis,
  });

  if (structuredSummary) {
    return structuredSummary;
  }

  if (summaryParts.length === 0) {
    return `Transcript insights were extracted for ${payload.subject}.`;
  }

  return `Meeting insights were extracted for ${payload.subject}. ${summaryParts.join(" ")}`;
}

function normalizeInsightPayload(payload: unknown): unknown {
  if (!payload || typeof payload !== "object") {
    return payload;
  }

  const candidate = payload as Record<string, unknown>;
  const speakerKeyPoints = Array.isArray(candidate.speaker_key_points)
    ? candidate.speaker_key_points.slice(0, 30)
    : [];
  const actionItems = Array.isArray(candidate.action_items)
    ? candidate.action_items.slice(0, 20)
    : [];
  const keyDecisions = Array.isArray(candidate.key_decisions)
    ? candidate.key_decisions.slice(0, 20)
    : [];
  const followUpActivities = Array.isArray(candidate.follow_up_activities)
    ? candidate.follow_up_activities.slice(0, 20)
    : [];
  const riskAnalysis = Array.isArray(candidate.risk_analysis)
    ? candidate.risk_analysis.slice(0, 20)
    : [];

  return {
    speaker_key_points: speakerKeyPoints,
    action_items: actionItems,
    key_decisions: keyDecisions,
    follow_up_activities: followUpActivities,
    risk_analysis: riskAnalysis,
    raw_summary:
      extractSummaryText(candidate.raw_summary) ||
      extractSummaryText(candidate.summary) ||
      extractSummaryText(candidate.overview) ||
      "",
  };
}

function buildTranscriptInsightPrompt(
  subject: string,
  startTime: string,
  endTime: string,
  transcriptContent: string
): string {
  return `Meeting Subject: ${subject}
Meeting Start: ${startTime}
Meeting End: ${endTime}

Transcript:
${transcriptContent}`;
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
  let bestMatch: Record<string, unknown> | null = null;
  let smallestDiff = Number.POSITIVE_INFINITY;

  for (const transcript of transcripts) {
    if (!transcript.createdDateTime) {
      continue;
    }

    const createdTime = new Date(String(transcript.createdDateTime)).getTime();
    const diff = Math.abs(createdTime - meetingEnd);

    if (diff < smallestDiff) {
      smallestDiff = diff;
      bestMatch = transcript;
    }
  }

  if (!bestMatch || smallestDiff > MAX_TRANSCRIPT_MATCH_WINDOW_MS) {
    return null;
  }

  let rawVtt = await getTranscriptContent(
    accessToken,
    teamsMeetingId,
    String(bestMatch.id)
  );

  if (!rawVtt) {
    return null;
  }

  const fullTranscriptContent = cleanVttTranscript(rawVtt);

  // Truncate only for the LLM — OneDrive gets the full transcript
  const transcriptContent =
    fullTranscriptContent.length > CHAR_LIMIT
      ? fullTranscriptContent.slice(0, CHAR_LIMIT)
      : fullTranscriptContent;

  return {
    meetingId: teamsMeetingId,
    transcriptId: String(bestMatch.id),
    transcriptCreatedAt: bestMatch.createdDateTime ? String(bestMatch.createdDateTime) : null,
    transcriptContent,
    fullTranscriptContent,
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

const TRANSCRIPT_INSIGHT_SYSTEM_PROMPT = `You are an expert meeting intelligence assistant specializing in processing noisy, multilingual Microsoft Teams transcripts.

The transcript you will receive is raw ASR (Automatic Speech Recognition) output. It may contain:
- Hinglish (Hindi + English mixed speech)
- ASR errors, garbled words, and broken sentences
- Filler words, repetitions, and incomplete thoughts
- Technical jargon related to software development

Your task is to extract structured meeting insights and rewrite them in clean, professional English.

Rules:
- Never copy raw transcript text verbatim unless you are rewriting it into cleaner English.
- Ignore filler and acknowledgement-only utterances.
- Translate Hindi or Hinglish into professional English.
- Do not hallucinate people, tasks, or dates.
- If an owner is unclear, use null.
- If a deadline is vague, keep the spoken phrase in deadline_text and only set deadline_iso when the exact ISO datetime can be safely inferred.
- Keep each item concise and meaningful.
- If a statement is fragmented, ambiguous, repeated, or sounds like ASR noise, omit it.
- Prefer fewer high-confidence items over many weak items.
- Do not output vague questions, one-liners, or broken phrases as key points, decisions, actions, risks, or follow-ups.
- For speaker_key_points, include at most one strong point per speaker.
- For action_items and follow_up_activities, only include work that is clearly committed or explicitly assigned.
- For key_decisions, include only final decisions, not proposals or open questions.
- For risk_analysis, include only concrete blockers or dependencies that were actually discussed.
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
raw_summary should be 2-4 sentences, focus on the real meeting outcome, and avoid repeating the same phrase.

key points should capture one clean, meaningful contribution per speaker.
Action items must focus on assigned or committed tasks.
Key decisions should include only finalized decisions.
Risk analysis should capture concrete concerns, blockers, dependencies, or quality risks discussed in the meeting.`;

const ONEDRIVE_FOLDER = APP_CONFIG.ONEDRIVE_FOLDER;

/**
 * Builds a clean Markdown file from raw transcript content for OneDrive archival.
 * Produces speaker-attributed entries matching the TranscriptDialog "Raw Transcript" tab.
 */
function buildRawTranscriptMarkdown(
  subject: string,
  startTime: string,
  rawTranscript: string
): string {
  // Import inline to avoid circular deps — parseRawTranscriptEntries is a pure util
  const lines = rawTranscript.split(/\r?\n/).filter(Boolean);
  const date = new Date(startTime).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" });

  let md = `# Raw Transcript: ${subject}\n\n`;
  md += `**Date:** ${date}\n\n`;
  md += `---\n\n`;

  if (lines.length === 0) {
    md += `_No transcript content available._\n`;
  } else {
    for (const line of lines) {
      md += `${line}\n\n`;
    }
  }

  return md;
}

/**
 * Generates a markdown file content from a stored insight for OneDrive archival.
 */
function buildInsightMarkdown(
  subject: string,
  startTime: string,
  insight: TranscriptInsight
): string {
  let md = `# Meeting Summary: ${subject}\n\n`;
  md += `**Date:** ${new Date(startTime).toLocaleString()}\n\n`;

  if (insight.raw_summary) {
    md += `## Overview\n${insight.raw_summary}\n\n`;
  }

  if (insight.key_decisions.length > 0) {
    md += `## Key Decisions\n`;
    insight.key_decisions.forEach((d) => (md += `- ${d.decision}\n`));
    md += `\n`;
  }

  if (insight.action_items.length > 0) {
    md += `## Action Items\n`;
    insight.action_items.forEach(
      (a) => (md += `- ${a.task} (Owner: ${a.owner ?? "Unassigned"})\n`)
    );
    md += `\n`;
  }

  if (insight.risk_analysis.length > 0) {
    md += `## Risks\n`;
    insight.risk_analysis.forEach(
      (r) => (md += `- **${r.severity} Risk:** ${r.risk}\n  *Mitigation:* ${r.mitigation}\n`)
    );
    md += `\n`;
  }

  if (insight.follow_up_activities.length > 0) {
    md += `## Follow-Up Activities\n`;
    insight.follow_up_activities.forEach(
      (f) => (md += `- ${f.activity} (Owner: ${f.owner ?? "Unassigned"})\n`)
    );
    md += `\n`;
  }

  return md;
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
    if (cachedInsight) {
      return {
        success: true,
        insight: {
          speaker_key_points: cachedInsight.speaker_key_points,
          action_items: cachedInsight.action_items,
          key_decisions: cachedInsight.key_decisions,
          follow_up_activities: cachedInsight.follow_up_activities,
          risk_analysis: cachedInsight.risk_analysis,
          raw_summary: cachedInsight.raw_summary,
          raw_transcript: transcriptResult.fullTranscriptContent,
        },
      };
    }

    const completion = await openai.chat.completions.create({
      model: llmEnv.LLM_MODEL_NAME,
      response_format: { type: "json_object" },
      temperature: 0.1,
      messages: [
        { role: "system", content: TRANSCRIPT_INSIGHT_SYSTEM_PROMPT },
        {
          role: "user",
          content: buildTranscriptInsightPrompt(
            subject,
            startTime,
            endTime,
            transcriptResult.transcriptContent
          ),
        },
      ],
    });

    const rawContent = completion.choices[0]?.message.content;
    if (!rawContent) {
      return { success: false, error: "Summary generation failed." };
    }

    const insight = TranscriptInsightSchema.safeParse(
      normalizeInsightPayload(parseTranscriptInsightResponse(rawContent))
    );

    if (!insight.success) {
      logErrorTrace("Transcript insight validation failed", insight.error);
      return { success: false, error: "Transcript insight validation failed." };
    }

    const sanitizedInsight = sanitizeInsight(insight.data);

    const normalizedInsight: TranscriptInsight = {
      ...sanitizedInsight,
      raw_summary:
        sanitizedInsight.raw_summary ||
        buildFallbackRawSummary({
          subject,
          speaker_key_points: sanitizedInsight.speaker_key_points,
          action_items: sanitizedInsight.action_items,
          key_decisions: sanitizedInsight.key_decisions,
          follow_up_activities: sanitizedInsight.follow_up_activities,
          risk_analysis: sanitizedInsight.risk_analysis,
        }),
    };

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

    // Await both OneDrive uploads in parallel — guaranteed delivery.
    // Using Promise.allSettled so one failure doesn't block the other.
    const safeSubject = subject.replace(/[^a-zA-Z0-9 ]/g, "").trim().replace(/ /g, "_");
    const dateSlug = new Date(startTime).toISOString().slice(0, 10);

    const summaryFilename = `${safeSubject}_${dateSlug}_Summary.md`;
    const transcriptFilename = `${safeSubject}_${dateSlug}_Transcript.md`;

    const summaryMarkdown = buildInsightMarkdown(subject, startTime, normalizedInsight);
    const rawTranscriptMarkdown = buildRawTranscriptMarkdown(subject, startTime, transcriptResult.fullTranscriptContent);

    const [summaryUpload, transcriptUpload] = await Promise.allSettled([
      uploadTranscriptToOneDrive(session.accessToken, summaryFilename, summaryMarkdown, ONEDRIVE_FOLDER),
      uploadTranscriptToOneDrive(session.accessToken, transcriptFilename, rawTranscriptMarkdown, APP_CONFIG.TRANSCRIPTS_FOLDER),
    ]);

    if (summaryUpload.status === "rejected") {
      logErrorTrace("OneDrive summary upload failed", summaryUpload.reason);
    }
    if (transcriptUpload.status === "rejected") {
      logErrorTrace("OneDrive raw transcript upload failed", transcriptUpload.reason);
    }

    return {
      success: true,
      insight: {
        ...normalizedInsight,
        raw_transcript: transcriptResult.fullTranscriptContent,
      },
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
        id, raw_summary, subject, start_time,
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

    // Fetch raw transcript from OneDrive — it is never stored in the DB.
    // The filename matches what generateTranscriptAction uploads.
    let rawTranscript = "";
    try {
      const safeSubject = row.subject.replace(/[^a-zA-Z0-9 ]/g, "").trim().replace(/ /g, "_");
      const dateSlug = new Date(row.start_time).toISOString().slice(0, 10);
      const expectedFilename = `${safeSubject}_${dateSlug}_Transcript.md`;

      const files = await listOneDriveFiles(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER);
      const match = (files as { name?: string; id?: string }[]).find(
        (f) => f.name === expectedFilename
      );

      if (match?.id) {
        rawTranscript = await getOneDriveFileContent(session.accessToken, match.id);
      }
    } catch (oneDriveErr) {
      logErrorTrace("fetchInsightByInsightIdAction: OneDrive transcript fetch failed", oneDriveErr);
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
