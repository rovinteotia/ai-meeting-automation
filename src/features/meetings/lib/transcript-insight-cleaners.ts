import { coerceString, tryParseJson, isRecord, normalizeText, dedupeByText } from "./transcript-insight-string-utils";
import { looksLowSignal } from "./transcript-insight-signal";
import type { TranscriptInsight } from "./transcript-insight-schema";

export function extractSummaryText(value: unknown): string {
  if (typeof value !== "string") return "";

  const trimmed = value.trim();
  if (!trimmed) return "";

  const parsed = tryParseJson(trimmed);
  if (isRecord(parsed)) {
    const nestedSummary =
      coerceString(parsed.raw_summary) ??
      coerceString(parsed.summary) ??
      coerceString(parsed.overview) ??
      coerceString(parsed.description) ??
      "";
    if (nestedSummary) return nestedSummary;
    return "";
  }

  return trimmed.replace(/\s+/g, " ").trim();
}

export function cleanOwner(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const cleaned = normalizeText(value);
  if (!cleaned) return null;
  if (cleaned.includes(",") || /\band\b/i.test(cleaned)) return null;

  const words = cleaned.split(" ").filter(Boolean);
  if (words.length === 0 || words.length > 3) return null;

  return cleaned;
}

export function cleanOptionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const cleaned = normalizeText(value);
  return cleaned && !looksLowSignal(cleaned) ? cleaned : null;
}

export function buildStructuredSummary(payload: {
  speaker_key_points: TranscriptInsight["speaker_key_points"];
  action_items: TranscriptInsight["action_items"];
  key_decisions: TranscriptInsight["key_decisions"];
  risk_analysis: TranscriptInsight["risk_analysis"];
}): string {
  const parts: string[] = [];

  const topPoint = payload.speaker_key_points[0]?.point;
  if (topPoint) parts.push(topPoint);

  const topDecision = payload.key_decisions[0]?.decision;
  if (topDecision) parts.push(`The team aligned on ${topDecision.charAt(0).toLowerCase()}${topDecision.slice(1)}`);

  const topAction = payload.action_items[0]?.task;
  if (topAction) parts.push(`Next, ${topAction.charAt(0).toLowerCase()}${topAction.slice(1)}`);

  const topRisk = payload.risk_analysis[0]?.risk;
  if (topRisk) parts.push(`A key risk remains around ${topRisk.charAt(0).toLowerCase()}${topRisk.slice(1)}`);

  return dedupeByText(parts, (item) => item, 3).join(". ").trim() + (parts.length ? "." : "");
}
