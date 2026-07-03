import { extractSummaryText } from "./transcript-insight-cleaners";

export function coerceSpeakerKeyPoints(items: unknown[]): Array<{ speaker: string; point: string }> {
  return items.flatMap((item) => {
    if (typeof item === "string") {
      const parsed = splitLabelledLine(item);
      return [{ speaker: parsed.label ?? "Unknown Speaker", point: parsed.value ?? item.trim() }];
    }

    if (!item || typeof item !== "object") return [];
    const candidate = item as Record<string, unknown>;
    const speaker = extractSummaryText(candidate.speaker) || "Unknown Speaker";
    const point = extractSummaryText(candidate.point) || extractSummaryText(candidate.summary) || "";
    return point ? [{ speaker, point }] : [];
  });
}

export function coerceActionItems(items: unknown[]): Array<{ task: string; owner: string | null; deadline_text: string | null; deadline_iso: string | null; notes: string | null }> {
  return items.flatMap((item) => {
    if (typeof item === "string") {
      const parsed = splitLabelledLine(item);
      return [{
        task: parsed.value ?? item.trim(),
        owner: parsed.label ?? null,
        deadline_text: null,
        deadline_iso: null,
        notes: null,
      }];
    }

    if (!item || typeof item !== "object") return [];
    const candidate = item as Record<string, unknown>;
    const task = extractSummaryText(candidate.task) || extractSummaryText(candidate.action) || "";
    if (!task) return [];
    return [{
      task,
      owner: extractSummaryText(candidate.owner) || null,
      deadline_text: extractSummaryText(candidate.deadline_text) || null,
      deadline_iso: extractSummaryText(candidate.deadline_iso) || null,
      notes: extractSummaryText(candidate.notes) || null,
    }];
  });
}

export function coerceDecisions(items: unknown[]): Array<{ decision: string }> {
  return items.flatMap((item) => {
    if (typeof item === "string") {
      return [{ decision: item.trim() }];
    }

    if (!item || typeof item !== "object") return [];
    const candidate = item as Record<string, unknown>;
    const decision = extractSummaryText(candidate.decision) || extractSummaryText(candidate.summary) || "";
    return decision ? [{ decision }] : [];
  });
}

export function coerceFollowUps(items: unknown[]): Array<{ activity: string; owner: string | null; deadline_text: string | null; deadline_iso: string | null }> {
  return items.flatMap((item) => {
    if (typeof item === "string") {
      return [{
        activity: item.trim(),
        owner: null,
        deadline_text: null,
        deadline_iso: null,
      }];
    }

    if (!item || typeof item !== "object") return [];
    const candidate = item as Record<string, unknown>;
    const activity = extractSummaryText(candidate.activity) || extractSummaryText(candidate.follow_up) || "";
    return activity
      ? [{
          activity,
          owner: extractSummaryText(candidate.owner) || null,
          deadline_text: extractSummaryText(candidate.deadline_text) || null,
          deadline_iso: extractSummaryText(candidate.deadline_iso) || null,
        }]
      : [];
  });
}

export function coerceRisks(items: unknown[]): Array<{ risk: string; severity: "High" | "Medium" | "Low"; owner: string | null; mitigation: string }> {
  return items.flatMap((item) => {
    if (typeof item === "string") {
      return [{
        risk: item.trim(),
        severity: "Medium" as const,
        owner: null,
        mitigation: "None discussed.",
      }];
    }

    if (!item || typeof item !== "object") return [];
    const candidate = item as Record<string, unknown>;
    const risk = extractSummaryText(candidate.risk) || extractSummaryText(candidate.issue) || "";
    if (!risk) return [];
    const severity = normalizeRiskSeverity(extractSummaryText(candidate.severity));
    return [{
      risk,
      severity,
      owner: extractSummaryText(candidate.owner) || null,
      mitigation: extractSummaryText(candidate.mitigation) || "None discussed.",
    }];
  });
}

function splitLabelledLine(value: string): { label: string | null; value: string | null } {
  const trimmed = value.trim();
  const match = trimmed.match(/^([^:\-]+?)\s*[:\-]\s*(.+)$/);
  if (!match) return { label: null, value: trimmed };
  return { label: match[1].trim() || null, value: match[2].trim() || null };
}

function normalizeRiskSeverity(value: string | null): "High" | "Medium" | "Low" {
  if (value === "High" || value === "Medium" || value === "Low") return value;
  return "Medium";
}
