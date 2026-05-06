export type RawTranscriptEntry = {
  speaker: string;
  text: string;
};

const UNKNOWN_SPEAKER = "Unknown Speaker";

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
