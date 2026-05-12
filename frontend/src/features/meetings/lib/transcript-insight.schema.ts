import { z } from "zod";

const NullableTrimmedString = z.string().trim().max(120).nullable().optional().default(null);
const NullableIsoDateTime = z.string().trim().datetime().nullable().optional().default(null);

export const TranscriptActionItemSchema = z.object({
  task: z.string().trim().min(1).max(300),
  owner: NullableTrimmedString,
  deadline_text: z.string().trim().max(120).nullable().optional().default(null),
  deadline_iso: NullableIsoDateTime,
  notes: z.string().trim().max(300).nullable().optional().default(null),
});

export const TranscriptDecisionSchema = z.object({
  decision: z.string().trim().min(1).max(300),
});

export const TranscriptSpeakerKeyPointSchema = z.object({
  speaker: z.string().trim().min(1).max(120),
  point: z.string().trim().min(1).max(400),
});

export const TranscriptFollowUpSchema = z.object({
  activity: z.string().trim().min(1).max(300),
  owner: NullableTrimmedString,
  deadline_text: z.string().trim().max(120).nullable().optional().default(null),
  deadline_iso: NullableIsoDateTime,
});

export const TranscriptRiskSchema = z.object({
  risk: z.string().trim().min(1).max(300),
  severity: z.enum(["High", "Medium", "Low"]),
  owner: NullableTrimmedString,
  mitigation: z.string().trim().min(1).max(300),
});

export const TranscriptInsightSchema = z.object({
  speaker_key_points: z.array(TranscriptSpeakerKeyPointSchema).max(30).default([]),
  action_items: z.array(TranscriptActionItemSchema).max(20).default([]),
  key_decisions: z.array(TranscriptDecisionSchema).max(20).default([]),
  follow_up_activities: z.array(TranscriptFollowUpSchema).max(20).default([]),
  risk_analysis: z.array(TranscriptRiskSchema).max(20).default([]),
  raw_summary: z.string().trim().max(4000).optional().default(""),
});

export type TranscriptActionItem = z.infer<typeof TranscriptActionItemSchema>;
export type TranscriptDecision = z.infer<typeof TranscriptDecisionSchema>;
export type TranscriptSpeakerKeyPoint = z.infer<typeof TranscriptSpeakerKeyPointSchema>;
export type TranscriptFollowUp = z.infer<typeof TranscriptFollowUpSchema>;
export type TranscriptRisk = z.infer<typeof TranscriptRiskSchema>;
export type TranscriptInsight = z.infer<typeof TranscriptInsightSchema>;

export const TranscriptInputSchema = z.object({
  joinUrl: z.string().url("joinUrl must be a valid URL"),
  subject: z.string().min(1, "Meeting subject cannot be empty"),
  startTime: z.string().datetime("startTime must be a valid ISO 8601 datetime"),
  endTime: z.string().datetime("endTime must be a valid ISO 8601 datetime"),
});

export type TranscriptInput = z.infer<typeof TranscriptInputSchema>;
