import type { Project, ProjectSignal } from "@/features/projects/types";
import { isFallbackProjectSummary } from "@/features/projects/lib/project-view";

export const PROJECT_NAME_STOP_WORDS = new Set([
  "a",
  "and",
  "chat",
  "daily",
  "discussion",
  "group",
  "invite",
  "meeting",
  "new",
  "project",
  "status",
  "sync",
  "team",
  "the",
  "weekly",
  "workstream",
]);

export const DISPLAY_NAME_STOP_PHRASES = [
  /\bteam\b/gi,
  /\bdaily\s+sync\b/gi,
  /\bnew\s+invite\b/gi,
  /\bproject\b/gi,
  /\bworkstream\b/gi,
];

export function normalizeName(value: string): string {
  return value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/&/g, " and ")
    .replace(/[_:/\\|()[\]{}]+/g, " ")
    .replace(/\s*-\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function slugify(value: string): string {
  const slug = normalizeName(value)
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "project";
}

export function dedupeStrings(values: string[], limit?: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const trimmed = value.trim();
    const key = trimmed.toLocaleLowerCase();
    if (!trimmed || seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(trimmed);

    if (limit && result.length >= limit) {
      break;
    }
  }

  return result;
}

export function getAnalysisDerivedValues(project: Project, values: string[]): string[] {
  return isFallbackProjectSummary(project.summary) ? [] : values;
}

export function mergeSignals(projects: Project[], sourceChatCount: number): ProjectSignal[] {
  const sourceSignal =
    sourceChatCount > 1
      ? [{ label: "Related chats", detail: `${sourceChatCount} Teams chats merged into this project` }]
      : [];

  return [
    ...sourceSignal,
    ...projects.flatMap((project) => project.signals),
  ].reduce<ProjectSignal[]>((signals, signal) => {
    const key = `${signal.label.toLocaleLowerCase()}:${signal.detail.toLocaleLowerCase()}`;
    const alreadyExists = signals.some(
      (item) => `${item.label.toLocaleLowerCase()}:${item.detail.toLocaleLowerCase()}` === key
    );

    if (!alreadyExists && signals.length < 4) {
      signals.push(signal);
    }

    return signals;
  }, []);
}

export function getMergedMessageWindow(projects: Project[]): Project["messageWindow"] {
  const firstMessageAt = dedupeStrings(
    projects.flatMap((project) => project.messageWindow.firstMessageAt ?? [])
  ).sort()[0] ?? null;
  const lastMessageAt = dedupeStrings(
    projects.flatMap((project) => project.messageWindow.lastMessageAt ?? [])
  ).sort().at(-1) ?? null;

  return {
    messageCount: projects.reduce((total, project) => total + project.messageWindow.messageCount, 0),
    firstMessageAt,
    lastMessageAt,
  };
}
