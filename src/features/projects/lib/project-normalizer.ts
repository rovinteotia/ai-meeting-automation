import type {
  Project,
  ProjectHealth,
  ProjectKnowledgeSource,
  ProjectSignal,
} from "@/features/projects/types";

type PartialProject = Partial<Project> & Pick<Project, "id" | "name" | "source">;

const VALID_HEALTH_VALUES: ProjectHealth[] = [
  "on-track",
  "at-risk",
  "blocked",
  "needs-review",
];

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeSignals(value: unknown): ProjectSignal[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return [];
    }

    const signal = item as { label?: unknown; detail?: unknown };
    if (typeof signal.label !== "string" || signal.label.trim().length === 0) {
      return [];
    }

    return [
      {
        label: signal.label.trim(),
        detail: typeof signal.detail === "string" ? signal.detail.trim() : "",
      },
    ];
  });
}

function normalizeKnowledgeSources(value: unknown): ProjectKnowledgeSource[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return [];
    }

    const source = item as { title?: unknown; path?: unknown };
    if (typeof source.title !== "string" || typeof source.path !== "string") {
      return [];
    }

    const title = source.title.trim();
    const path = source.path.trim();

    if (!title || !path) {
      return [];
    }

    return [{ title, path }];
  });
}

function normalizeHealth(value: unknown): ProjectHealth {
  return typeof value === "string" && VALID_HEALTH_VALUES.includes(value as ProjectHealth)
    ? (value as ProjectHealth)
    : "needs-review";
}

function normalizeConfidence(value: unknown): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return 0;
  }

  return Math.max(0, Math.min(100, value));
}

function normalizeOptionalString(value: unknown): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

export function normalizeStoredProject(project: PartialProject): Project {
  return {
    id: project.id,
    name: project.name,
    source: project.source,
    confidence: normalizeConfidence(project.confidence),
    classification: project.classification === "workstream" ? "workstream" : "project",
    health: normalizeHealth(project.health),
    summary: typeof project.summary === "string" ? project.summary.trim() : "",
    contextSummary: typeof project.contextSummary === "string" ? project.contextSummary.trim() : "",
    keyCapabilities: normalizeStringArray(project.keyCapabilities),
    techStack: normalizeStringArray(project.techStack),
    stakeholders: normalizeStringArray(project.stakeholders),
    businessOutcomes: normalizeStringArray(project.businessOutcomes),
    knowledgeSources: normalizeKnowledgeSources(project.knowledgeSources),
    objectives: normalizeStringArray(project.objectives),
    currentWork: normalizeStringArray(project.currentWork),
    recentHighlights: normalizeStringArray(project.recentHighlights),
    nextSteps: normalizeStringArray(project.nextSteps),
    blockers: normalizeStringArray(project.blockers),
    participants: normalizeStringArray(project.participants),
    signals: normalizeSignals(project.signals),
    sourceChatIds: normalizeStringArray(project.sourceChatIds).length
      ? normalizeStringArray(project.sourceChatIds)
      : [project.id],
    sourceChatTitles: normalizeStringArray(project.sourceChatTitles).length
      ? normalizeStringArray(project.sourceChatTitles)
      : [project.name],
    projectOwner: normalizeOptionalString(project.projectOwner) ?? null,
    messageWindow: {
      messageCount:
        typeof project.messageWindow?.messageCount === "number" &&
        !Number.isNaN(project.messageWindow.messageCount)
          ? project.messageWindow.messageCount
          : 0,
      firstMessageAt: normalizeOptionalString(project.messageWindow?.firstMessageAt) ?? null,
      lastMessageAt: normalizeOptionalString(project.messageWindow?.lastMessageAt) ?? null,
    },
    createdDateTime: normalizeOptionalString(project.createdDateTime) ?? null,
    lastUpdatedDateTime: normalizeOptionalString(project.lastUpdatedDateTime) ?? null,
    webUrl: normalizeOptionalString(project.webUrl) ?? null,
  };
}

