import { describe, expect, it } from "vitest";
import {
  buildFallbackRawSummary,
  normalizeInsightPayload,
  sanitizeInsight,
} from "./transcript-insight-normalization";
import type { TranscriptInsight } from "./transcript-insight-schema";

describe("transcript insight normalization", () => {
  it("sanitizes duplicate and low-signal items", () => {
    const payload: TranscriptInsight = {
      speaker_key_points: [
        { speaker: "Alex", point: "Finalize the Graph sync retry flow this sprint." },
        { speaker: "Alex", point: "Finalize the Graph sync retry flow this sprint." },
      ],
      action_items: [
        {
          task: "Finalize the Graph sync retry flow this sprint.",
          owner: "Alex",
          deadline_text: null,
          deadline_iso: null,
          notes: null,
        },
        {
          task: "test only",
          owner: "Alex and Priya",
          deadline_text: null,
          deadline_iso: null,
          notes: "someone will pick it up",
        },
      ],
      key_decisions: [
        { decision: "Ship the OneDrive sync update behind the current release train." },
        { decision: "Ship the OneDrive sync update behind the current release train." },
      ],
      follow_up_activities: [
        {
          activity: "Prepare rollout notes for the support team.",
          owner: "Priya",
          deadline_text: null,
          deadline_iso: null,
        },
      ],
      risk_analysis: [
        {
          risk: "Graph throttling can delay large tenant sync jobs.",
          severity: "High",
          owner: "Alex",
          mitigation: "Cap concurrency and add retry-aware telemetry for failed uploads.",
        },
      ],
      raw_summary: "{\"speaker_key_points\":[]}",
    };

    const sanitized = sanitizeInsight(payload);

    expect(sanitized.speaker_key_points).toHaveLength(1);
    expect(sanitized.action_items).toHaveLength(1);
    expect(sanitized.key_decisions).toHaveLength(1);
    expect(sanitized.raw_summary).toContain("Finalize the Graph sync retry flow");
  });

  it("extracts summary content from embedded JSON payloads", () => {
    const normalized = normalizeInsightPayload({
      raw_summary:
        '{"raw_summary":"The team aligned on tightening sync concurrency before release.","action_items":[{"task":"Add tests"}]}',
    }) as { raw_summary: string; action_items: unknown[] };

    expect(normalized.raw_summary).toBe(
      "The team aligned on tightening sync concurrency before release."
    );
    expect(normalized.action_items).toHaveLength(1);
  });

  it("builds a useful fallback summary from structured insight", () => {
    const summary = buildFallbackRawSummary({
      subject: "Production Readiness Review",
      speaker_key_points: [
        {
          speaker: "Alex",
          point: "The production rollout now depends on adding quality-gate tests.",
        },
      ],
      action_items: [
        {
          task: "Add Vitest coverage for the critical utility flows.",
          owner: "Alex",
          deadline_text: null,
          deadline_iso: null,
          notes: null,
        },
      ],
      key_decisions: [
        { decision: "Hold release promotion until the regression suite is in place." },
      ],
      follow_up_activities: [],
      risk_analysis: [],
    });

    expect(summary).toContain("production rollout");
    expect(summary).toContain("hold release promotion");
  });
});
