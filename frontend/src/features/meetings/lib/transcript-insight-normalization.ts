import type { TranscriptInsight } from "@/features/meetings/lib/transcript-insight-schema";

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function normalizeText(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/[â€œâ€]/g, '"')
    .replace(/[â€˜â€™]/g, "'")
    .trim();
}

export function normalizeForComparison(value: string): string {
  return normalizeText(value)
    .toLocaleLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function looksLikeStructuredPayloadText(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.startsWith("{") ||
    trimmed.startsWith("[") ||
    normalizeForComparison(trimmed).includes("speaker key points") ||
    normalizeForComparison(trimmed).includes("action items")
  );
}

function looksLikeReadableSummary(value: string): boolean {
  return !looksLikeStructuredPayloadText(value) && looksLikeMeaningfulSummary(value);
}

export function hasInsightContent(
  insight: Pick<
    TranscriptInsight,
    | "speaker_key_points"
    | "action_items"
    | "key_decisions"
    | "follow_up_activities"
    | "risk_analysis"
    | "raw_summary"
  >
): boolean {
  return (
    looksLikeReadableSummary(insight.raw_summary) ||
    insight.speaker_key_points.length > 0 ||
    insight.action_items.length > 0 ||
    insight.key_decisions.length > 0 ||
    insight.follow_up_activities.length > 0 ||
    insight.risk_analysis.length > 0
  );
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
  if (isRecord(parsed)) {
    const nestedSummary =
      coerceString(parsed.raw_summary) ??
      coerceString(parsed.summary) ??
      coerceString(parsed.overview) ??
      coerceString(parsed.description) ??
      "";
    if (nestedSummary) {
      return nestedSummary;
    }

    return "";
  }

  return trimmed.replace(/\s+/g, " ").trim();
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

  if (value.includes("?") && words.length < 8) {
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

export function sanitizeInsight(payload: TranscriptInsight): TranscriptInsight {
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
  const raw_summary = looksLikeReadableSummary(candidateSummary)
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

export function buildFallbackRawSummary(payload: {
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

export function normalizeInsightPayload(payload: unknown): unknown {
  if (!payload || typeof payload !== "object") {
    return payload;
  }

  const candidate = payload as Record<string, unknown>;
  const embeddedSummaryPayload = (() => {
    const rawSummary = coerceString(candidate.raw_summary);
    if (!rawSummary) {
      return null;
    }

    const parsed = tryParseJson(rawSummary);
    return isRecord(parsed) ? parsed : null;
  })();
  const source = embeddedSummaryPayload ?? candidate;
  const speakerKeyPoints = Array.isArray(candidate.speaker_key_points)
    ? candidate.speaker_key_points.slice(0, 30)
    : Array.isArray(source.speaker_key_points)
      ? source.speaker_key_points.slice(0, 30)
      : [];
  const actionItems = Array.isArray(candidate.action_items)
    ? candidate.action_items.slice(0, 20)
    : Array.isArray(source.action_items)
      ? source.action_items.slice(0, 20)
      : [];
  const keyDecisions = Array.isArray(candidate.key_decisions)
    ? candidate.key_decisions.slice(0, 20)
    : Array.isArray(source.key_decisions)
      ? source.key_decisions.slice(0, 20)
      : [];
  const followUpActivities = Array.isArray(candidate.follow_up_activities)
    ? candidate.follow_up_activities.slice(0, 20)
    : Array.isArray(source.follow_up_activities)
      ? source.follow_up_activities.slice(0, 20)
      : [];
  const riskAnalysis = Array.isArray(candidate.risk_analysis)
    ? candidate.risk_analysis.slice(0, 20)
    : Array.isArray(source.risk_analysis)
      ? source.risk_analysis.slice(0, 20)
      : [];

  return {
    speaker_key_points: speakerKeyPoints,
    action_items: actionItems,
    key_decisions: keyDecisions,
    follow_up_activities: followUpActivities,
    risk_analysis: riskAnalysis,
    raw_summary:
      extractSummaryText(candidate.raw_summary) ||
      extractSummaryText(source.raw_summary) ||
      extractSummaryText(candidate.summary) ||
      extractSummaryText(source.summary) ||
      extractSummaryText(candidate.overview) ||
      extractSummaryText(source.overview) ||
      "",
  };
}
