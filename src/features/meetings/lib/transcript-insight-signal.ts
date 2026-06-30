import { normalizeForComparison } from "./transcript-insight-string-utils";

const repeatedPhrases = [
  "vendor not identified",
  "test it out on local",
  "create an api for stored procedures",
];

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

export function looksLikeStructuredPayloadText(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.startsWith("{") ||
    trimmed.startsWith("[") ||
    normalizeForComparison(trimmed).includes("speaker key points") ||
    normalizeForComparison(trimmed).includes("action items")
  );
}

export function looksLowSignal(value: string): boolean {
  const text = normalizeForComparison(value);
  if (!text) return true;

  const words = text.split(" ").filter(Boolean);
  if (words.length < 4) return true;
  if (value.includes("?") && words.length < 8) return true;

  return bannedFragments.some((fragment) => text.includes(fragment));
}

export function looksLikeMeaningfulSummary(value: string): boolean {
  const text = normalizeForComparison(value);
  if (!text) return false;

  const words = text.split(" ").filter(Boolean);
  if (words.length < 12) return false;
  if (looksLowSignal(value)) return false;

  const repeatedMatches = repeatedPhrases.filter((phrase) => text.includes(phrase)).length;
  return repeatedMatches < 3;
}

export function looksLikeReadableSummary(value: string): boolean {
  return !looksLikeStructuredPayloadText(value) && looksLikeMeaningfulSummary(value);
}
