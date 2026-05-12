import "server-only";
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

  const candidate = payload as Record<string, unknown>;

  // Map fuzzy health values to valid enum members
  let health = typeof candidate.health === "string" ? candidate.health.toLowerCase().trim() : "needs-review";
  if (health.includes("track") || health.includes("green") || health.includes("healthy") || health.includes("good")) {
    health = "on-track";
  } else if (health.includes("risk") || health.includes("amber") || health.includes("warning")) {
    health = "at-risk";
  } else if (health.includes("block") || health.includes("red") || health.includes("stuck")) {
    health = "blocked";
  } else if (health.includes("review") || health.includes("unsure") || health.includes("pending")) {
    health = "needs-review";
  }

  // Ensure health is one of the allowed values, otherwise fallback
  const validHealths = ["on-track", "at-risk", "blocked", "needs-review"];
  if (!validHealths.includes(health)) {
    health = "needs-review";
  }

  // Provide a minimum summary if empty to avoid Zod min(1) failure
  let summary = typeof candidate.summary === "string" ? candidate.summary.trim() : "";
  if (!summary) {
    summary = "No detailed project summary could be derived from the recent chat activity.";
  }

  return {
    ...candidate,
    health,
    summary: summary.slice(0, 700),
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

