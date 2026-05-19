import type { TranscriptInsight } from "@/features/meetings/lib/transcript-insight-schema";
import {
  buildAnalysisTranscriptEntries,
  isLikelyLowSignalTranscriptText,
} from "@/features/meetings/lib/raw-transcript";

const MAX_FALLBACK_SPEAKERS = 5;
const MIN_USEFUL_WORDS = 6;
const MAX_SPEAKER_POINT_LENGTH = 220;

const FILLER_PHRASES = new Set([
  "hello",
  "okay",
  "thanks",
  "thank you",
  "yes",
  "no",
  "yeah",
  "hmm",
  "ohh",
  "good morning",
]);

const TOPIC_RULES = [
  { pattern: /\bagent(?:ic)?\b/i, label: "agent workflow" },
  { pattern: /\bivu\b/i, label: "IVU" },
  { pattern: /\bclaude\b/i, label: "Claude" },
  { pattern: /\brelease\s*note/i, label: "release notes" },
  { pattern: /\bproduction\b|\bprod\b/i, label: "production" },
  { pattern: /\btesting?\b|\btest\b/i, label: "testing" },
  { pattern: /\badmin\b/i, label: "admin access" },
  { pattern: /\btimeline\b|\bstatus\b/i, label: "timeline/status updates" },
  { pattern: /\bteam\s*member/i, label: "team membership" },
  { pattern: /\brefresh\b/i, label: "refresh flow" },
];

type SpeakerStats = {
  speaker: string;
  utteranceCount: number;
  wordCount: number;
  topSnippet: string | null;
};

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function normalizeForComparison(value: string): string {
  return normalizeText(value)
    .toLocaleLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isUsefulTranscriptText(text: string): boolean {
  const normalized = normalizeForComparison(text);
  if (!normalized || FILLER_PHRASES.has(normalized) || isLikelyLowSignalTranscriptText(text)) {
    return false;
  }

  return normalized.split(" ").filter(Boolean).length >= MIN_USEFUL_WORDS;
}

function formatList(items: string[]): string {
  if (items.length === 0) {
    return "";
  }

  if (items.length === 1) {
    return items[0];
  }

  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function extractTopics(text: string): string[] {
  const topics = TOPIC_RULES.filter((rule) => rule.pattern.test(text)).map((rule) => rule.label);
  return Array.from(new Set(topics)).slice(0, 5);
}

function getSpeakerStats(transcriptContent: string): SpeakerStats[] {
  const stats = new Map<string, SpeakerStats>();

  for (const entry of buildAnalysisTranscriptEntries(transcriptContent)) {
    const speaker = normalizeText(entry.speaker);
    const text = normalizeText(entry.text);
    if (!speaker || !isUsefulTranscriptText(text)) {
      continue;
    }

    const current = stats.get(speaker) ?? {
      speaker,
      utteranceCount: 0,
      wordCount: 0,
      topSnippet: null,
    };
    current.utteranceCount += 1;
    current.wordCount += normalizeForComparison(text).split(" ").filter(Boolean).length;
    if (!current.topSnippet || text.length > current.topSnippet.length) {
      current.topSnippet = text;
    }
    stats.set(speaker, current);
  }

  return Array.from(stats.values()).sort((a, b) => b.wordCount - a.wordCount);
}

function buildFallbackSummary(subject: string, speakerStats: SpeakerStats[], topics: string[]): string {
  const participants = speakerStats.map((item) => item.speaker).slice(0, 4);
  const topicText = formatList(topics);
  const participantText = formatList(participants);

  const sentences = [
    `The AI model could not produce a confident structured summary for "${subject}", so this is a conservative fallback based on the raw transcript.`,
  ];

  if (participantText) {
    sentences.push(`The discussion includes participation from ${participantText}.`);
  }

  if (topicText) {
    sentences.push(`The clearest recurring signals mention ${topicText}.`);
  }

  sentences.push("Please review the raw transcript for exact decisions, owners, and commitments.");
  return sentences.join(" ");
}

function buildSpeakerFallbackPoints(speakerStats: SpeakerStats[]): TranscriptInsight["speaker_key_points"] {
  return speakerStats.slice(0, MAX_FALLBACK_SPEAKERS).map((item) => ({
    speaker: item.speaker,
    point: item.topSnippet
      ? summarizeFallbackSnippet(item.topSnippet)
      : item.utteranceCount > 1
        ? `Participated actively in the discussion, but the transcript quality was too noisy to extract a reliable individual update.`
        : `Participated in the discussion, but the transcript quality was too noisy to extract a reliable individual update.`,
  }));
}

export function buildTranscriptFallbackInsight(
  subject: string,
  transcriptContent: string
): TranscriptInsight {
  const speakerStats = getSpeakerStats(transcriptContent);
  const topics = extractTopics(transcriptContent);

  return {
    speaker_key_points: buildSpeakerFallbackPoints(speakerStats),
    action_items: [],
    key_decisions: [],
    follow_up_activities: [],
    risk_analysis: [],
    raw_summary: buildFallbackSummary(subject, speakerStats, topics),
  };
}

function summarizeFallbackSnippet(value: string): string {
  const normalized = normalizeText(value);
  if (!normalized) {
    return "Shared an update, but the transcript remained too noisy to recover a stronger point.";
  }

  if (normalized.length <= MAX_SPEAKER_POINT_LENGTH) {
    return normalized;
  }

  return `${normalized.slice(0, MAX_SPEAKER_POINT_LENGTH - 3).trim()}...`;
}
