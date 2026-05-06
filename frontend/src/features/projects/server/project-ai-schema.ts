import { z } from "zod";

// ---------------------------------------------------------------------------
// LLM response schema
// ---------------------------------------------------------------------------

export const ProjectAnalysisSchema = z.object({
  isProject: z.boolean(),
  classification: z.enum(["project", "workstream", "status-only", "personal", "misc"]),
  projectName: z.string().trim().max(100).default(""),
  confidence: z.number().min(0).max(100),
  health: z.enum(["on-track", "at-risk", "blocked", "needs-review"]).default("needs-review"),
  summary: z.string().trim().min(1).max(700),
  contextSummary: z.string().trim().max(700).default(""),
  keyCapabilities: z.array(z.string().trim().min(1).max(180)).max(5).default([]),
  techStack: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  stakeholders: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  businessOutcomes: z.array(z.string().trim().min(1).max(180)).max(5).default([]),
  objectives: z.array(z.string().trim().min(1).max(180)).max(4).default([]),
  currentWork: z.array(z.string().trim().min(1).max(180)).max(5).default([]),
  recentHighlights: z.array(z.string().trim().min(1).max(180)).max(4).default([]),
  nextSteps: z.array(z.string().trim().min(1).max(180)).max(5).default([]),
  blockers: z.array(z.string().trim().min(1).max(180)).max(4).default([]),
  participants: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  signals: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        detail: z.string().trim().max(180).optional().default(""),
      })
    )
    .max(4)
    .default([]),
  projectOwner: z.string().trim().max(80).optional().default(""),
});

export type ParsedProjectAnalysis = z.infer<typeof ProjectAnalysisSchema>;

// ---------------------------------------------------------------------------
// Payload normalization (pre-Zod parse)
// ---------------------------------------------------------------------------

export function normalizeParsedAnalysisPayload(payload: unknown): unknown {
  if (!payload || typeof payload !== "object") {
    return payload;
  }

  const candidate = payload as {
    contextSummary?: unknown;
    keyCapabilities?: unknown;
    techStack?: unknown;
    stakeholders?: unknown;
    businessOutcomes?: unknown;
    objectives?: unknown;
    currentWork?: unknown;
    recentHighlights?: unknown;
    nextSteps?: unknown;
    blockers?: unknown;
    participants?: unknown;
    signals?: unknown;
  };

  return {
    ...candidate,
    contextSummary:
      typeof candidate.contextSummary === "string"
        ? candidate.contextSummary.slice(0, 700)
        : candidate.contextSummary,
    keyCapabilities: Array.isArray(candidate.keyCapabilities)
      ? candidate.keyCapabilities.slice(0, 5)
      : candidate.keyCapabilities,
    techStack: Array.isArray(candidate.techStack)
      ? candidate.techStack.slice(0, 8)
      : candidate.techStack,
    stakeholders: Array.isArray(candidate.stakeholders)
      ? candidate.stakeholders.slice(0, 8)
      : candidate.stakeholders,
    businessOutcomes: Array.isArray(candidate.businessOutcomes)
      ? candidate.businessOutcomes.slice(0, 5)
      : candidate.businessOutcomes,
    objectives: Array.isArray(candidate.objectives)
      ? candidate.objectives.slice(0, 4)
      : candidate.objectives,
    currentWork: Array.isArray(candidate.currentWork)
      ? candidate.currentWork.slice(0, 5)
      : candidate.currentWork,
    recentHighlights: Array.isArray(candidate.recentHighlights)
      ? candidate.recentHighlights.slice(0, 4)
      : candidate.recentHighlights,
    nextSteps: Array.isArray(candidate.nextSteps)
      ? candidate.nextSteps.slice(0, 5)
      : candidate.nextSteps,
    blockers: Array.isArray(candidate.blockers)
      ? candidate.blockers.slice(0, 4)
      : candidate.blockers,
    participants: Array.isArray(candidate.participants)
      ? candidate.participants.slice(0, 20)
      : candidate.participants,
    signals: Array.isArray(candidate.signals) ? candidate.signals.slice(0, 4) : candidate.signals,
  };
}
