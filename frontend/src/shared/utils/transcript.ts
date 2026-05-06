/**
 * Strips WEBVTT headers, timestamps, and sequence numbers from a transcript string.
 * This significantly reduces character count while preserving actual dialogue and speaker tags.
 */
export function cleanVttTranscript(vtt: string): string {
  return vtt
    .replace(/WEBVTT/g, "")
    .replace(/\d+\r?\n\d{2}:\d{2}:\d{2}.\d{3} --> \d{2}:\d{2}:\d{2}.\d{3}/g, "")
    .replace(/\d{2}:\d{2}:\d{2}.\d{3} --> \d{2}:\d{2}:\d{2}.\d{3}/g, "")
    .replace(/\r?\n{2,}/g, "\n")
    .trim();
}
