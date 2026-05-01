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

/**
 * Returns initials for a given name string.
 * Example: "Achman Saxena" -> "AS"
 */
export function getInitials(name: string | null | undefined): string {
  if (!name) return "U";
  
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
