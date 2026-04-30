import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Strips WEBVTT headers, timestamps, and sequence numbers from a transcript string.
 * This significantly reduces character count while preserving actual dialogue and speaker tags.
 */
export function cleanVttTranscript(vtt: string): string {
  return vtt
    .replace(/WEBVTT/g, "")
    // Matches: 
    // 1
    // 00:00:00.000 --> 00:00:05.000
    .replace(/\d+\r?\n\d{2}:\d{2}:\d{2}.\d{3} --> \d{2}:\d{2}:\d{2}.\d{3}/g, "")
    // Also handle cases without sequence numbers or different spacing
    .replace(/\d{2}:\d{2}:\d{2}.\d{3} --> \d{2}:\d{2}:\d{2}.\d{3}/g, "")
    .replace(/\r?\n{2,}/g, "\n")
    .trim();
}
