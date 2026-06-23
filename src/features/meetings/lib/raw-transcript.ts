export type RawTranscriptEntry = {
  speaker: string;
  text: string;
};

const UNKNOWN_SPEAKER = "Unknown Speaker";
const MAX_ANALYSIS_ENTRY_LENGTH = 320;

const GENERIC_NOISE_PATTERNS = [
  /^\(?(?:background )?(?:noise|music|silence|inaudible|unintelligible)\)?$/i,
  /^(?:uh|um|hmm|hmmm|huh|ah|oh|ohh|hii?|hello|bye|thanks|thank you|okay|ok|yes|yeah|no|right)[.!?]*$/i,
  /^(?:system|ext|test|audio|video|screen share|screen sharing)[.!?]*$/i,
];

export function parseRawTranscriptEntries(transcript: string): RawTranscriptEntry[] {
  const lines = transcript
    .split(/\r?\n/)
    .map((line) => sanitizeText(stripInlineTags(line)))
    .filter(Boolean);

  const entries: RawTranscriptEntry[] = [];

  for (const line of lines) {
    const taggedSpeakerMatch = line.match(/^<(?:v\s+)?([^>]+)>\s*(.*)$/i);
    if (taggedSpeakerMatch) {
      const speaker = sanitizeSpeaker(taggedSpeakerMatch[1]);
      const text = sanitizeText(taggedSpeakerMatch[2]);
      pushTranscriptEntry(entries, speaker, text);
      continue;
    }

    const colonSpeakerMatch = line.match(/^([^:]{1,80}?)\s*:\s+(.+)$/);
    if (colonSpeakerMatch) {
      const speaker = sanitizeSpeaker(colonSpeakerMatch[1]);
      const text = sanitizeText(colonSpeakerMatch[2]);
      pushTranscriptEntry(entries, speaker, text);
      continue;
    }

    if (line.startsWith("<") && line.endsWith(">")) {
      pushTranscriptEntry(entries, sanitizeSpeaker(line.slice(1, -1)), "");
      continue;
    }

    appendToLastEntry(entries, line);
  }

  return entries.filter((entry) => entry.text);
}

export function isLikelyLowSignalTranscriptText(text: string): boolean {
  const normalized = sanitizeText(text).toLocaleLowerCase();
  if (!normalized) {
    return true;
  }

  if (GENERIC_NOISE_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return true;
  }

  const words = normalized.split(/\s+/).filter(Boolean);
  if (words.length <= 2) {
    return true;
  }

  const alphaWordCount = words.filter((word) => /[a-z]{2,}/i.test(word)).length;
  if (alphaWordCount < Math.min(2, words.length)) {
    return true;
  }

  const uniqueWords = new Set(words.map((word) => word.replace(/[^a-z0-9]/gi, ""))).size;
  if (words.length >= 5 && uniqueWords <= 2) {
    return true;
  }

  return false;
}

export function buildAnalysisTranscriptEntries(transcript: string): RawTranscriptEntry[] {
  const parsedEntries = parseRawTranscriptEntries(transcript);
  const refinedEntries: RawTranscriptEntry[] = [];

  for (const entry of parsedEntries) {
    const speaker = sanitizeSpeaker(entry.speaker);
    const text = refineTranscriptText(entry.text);

    if (!text || isLikelyLowSignalTranscriptText(text)) {
      continue;
    }

    const previousEntry = refinedEntries.at(-1);
    if (previousEntry && previousEntry.speaker === speaker) {
      previousEntry.text = truncateAnalysisEntry(
        `${previousEntry.text} ${text}`.trim()
      );
      continue;
    }

    if (
      previousEntry &&
      speaker === UNKNOWN_SPEAKER &&
      shouldAppendAnonymousFragment(text)
    ) {
      previousEntry.text = truncateAnalysisEntry(
        `${previousEntry.text} ${text}`.trim()
      );
      continue;
    }

    refinedEntries.push({
      speaker,
      text: truncateAnalysisEntry(text),
    });
  }

  return refinedEntries;
}

export function buildAnalysisTranscriptText(
  transcript: string,
  maxChars = 30_000
): string {
  const lines: string[] = [];
  let totalChars = 0;

  for (const entry of buildAnalysisTranscriptEntries(transcript)) {
    const line = `${entry.speaker}: ${entry.text}`;
    if (totalChars + line.length > maxChars && lines.length > 0) {
      break;
    }

    lines.push(line);
    totalChars += line.length + 1;
  }

  return lines.join("\n").trim();
}

function pushTranscriptEntry(entries: RawTranscriptEntry[], speaker: string, text: string): void {
  const normalizedSpeaker = speaker || UNKNOWN_SPEAKER;
  if (!text) {
    entries.push({ speaker: normalizedSpeaker, text: "" });
    return;
  }

  const previousEntry = entries.at(-1);
  if (previousEntry && previousEntry.speaker === normalizedSpeaker) {
    previousEntry.text = `${previousEntry.text} ${text}`.trim();
    return;
  }

  entries.push({ speaker: normalizedSpeaker, text });
}

function appendToLastEntry(entries: RawTranscriptEntry[], text: string): void {
  if (!text) {
    return;
  }

  const previousEntry = entries.at(-1);
  if (!previousEntry) {
    entries.push({ speaker: UNKNOWN_SPEAKER, text });
    return;
  }

  previousEntry.text = `${previousEntry.text} ${text}`.trim();
}

function stripInlineTags(value: string): string {
  return value
    .replace(/<\/?c(\.[^>]*)?>/gi, "")
    .replace(/<\/v>/gi, "")
    .replace(/<\/?i>/gi, "")
    .replace(/<\/?b>/gi, "")
    .replace(/&nbsp;/gi, " ");
}

function sanitizeSpeaker(value: string): string {
  return sanitizeText(value.replace(/^v\s+/i, "").replace(/[<>]/g, "")) || UNKNOWN_SPEAKER;
}

function sanitizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function refineTranscriptText(value: string): string {
  return sanitizeText(
    value
      .replace(/\[[^\]]+\]/g, " ")
      .replace(/\((?:noise|inaudible|unclear|silence)\)/gi, " ")
      .replace(/\b([a-z]+)(?:\s+\1\b){1,}/gi, "$1")
      .replace(/[^\S\r\n]+/g, " ")
      .replace(/\s+([,.!?])/g, "$1")
  );
}

function shouldAppendAnonymousFragment(text: string): boolean {
  return text.split(/\s+/).filter(Boolean).length <= 6;
}

function truncateAnalysisEntry(text: string): string {
  if (text.length <= MAX_ANALYSIS_ENTRY_LENGTH) {
    return text;
  }

  return `${text.slice(0, MAX_ANALYSIS_ENTRY_LENGTH - 3).trim()}...`;
}
