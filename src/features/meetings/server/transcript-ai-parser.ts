import type { TranscriptInsight } from "@/features/meetings/lib/transcript-insight-schema";

export function cleanModelText(value: string): string {
  return value
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function normalizeSectionName(value: string): string {
  return value
    .toLocaleLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();
}

export function parseLegacyTranscriptInsight(rawContent: string): Partial<TranscriptInsight> {
  const lines = cleanModelText(rawContent)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const sections: Record<string, string[]> = {};
  let currentSection = "raw_summary";
  sections[currentSection] = [];

  for (const line of lines) {
    const normalized = normalizeSectionName(line.replace(/:$/, ""));
    if (
      [
        "key points",
        "decision items",
        "action items",
        "risk analysis",
        "follow up activities",
        "summary",
      ].includes(normalized)
    ) {
      currentSection = normalized;
      sections[currentSection] = sections[currentSection] ?? [];
      continue;
    }

    sections[currentSection] = sections[currentSection] ?? [];
    sections[currentSection].push(line);
  }

  const speaker_key_points = (sections["key points"] ?? [])
    .map((line) => line.replace(/^[-*]\s*/, ""))
    .map((line) => {
      const match = line.match(/^([^:]+?)\s*[:\-]\s*(.+)$/);
      if (match) {
        return { speaker: match[1].trim(), point: match[2].trim() };
      }

      const discussedMatch = line.match(/^(.+?)\s+(discussed|mentioned|reported|explained|shared)\s+(.+)$/i);
      if (discussedMatch) {
        return {
          speaker: discussedMatch[1].trim(),
          point: `${discussedMatch[2]} ${discussedMatch[3]}`.trim(),
        };
      }

      return null;
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const key_decisions = (sections["decision items"] ?? [])
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter((line) => line && !/^none identified\.?$/i.test(line))
    .map((decision) => ({ decision }));

  const action_items = (sections["action items"] ?? [])
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter((line) => line && !/^none identified\.?$/i.test(line))
    .map((line) => {
      const bracketMatch = line.match(/^\[(.+?)\]\s*(.+)$/);
      if (bracketMatch) {
        return {
          owner: bracketMatch[1].trim(),
          task: bracketMatch[2].trim(),
          deadline_text: null,
          deadline_iso: null,
          notes: null,
        };
      }

      return {
        owner: null,
        task: line,
        deadline_text: null,
        deadline_iso: null,
        notes: null,
      };
    });

  const follow_up_activities = (sections["follow up activities"] ?? [])
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter((line) => line && !/^none identified\.?$/i.test(line))
    .map((activity) => ({
      activity,
      owner: null,
      deadline_text: null,
      deadline_iso: null,
    }));

  const risk_analysis = (() => {
    const riskLines = sections["risk analysis"] ?? [];
    const items: TranscriptInsight["risk_analysis"] = [];
    let currentRisk: TranscriptInsight["risk_analysis"][number] | null = null;

    for (const rawLine of riskLines) {
      const line = rawLine.replace(/^[-*]\s*/, "").trim();

      if (/^risk\s*:/i.test(line)) {
        if (currentRisk) {
          items.push(currentRisk);
        }
        currentRisk = {
          risk: line.replace(/^risk\s*:/i, "").trim(),
          severity: "Medium",
          owner: null,
          mitigation: "None discussed.",
        };
        continue;
      }

      if (!currentRisk) {
        continue;
      }

      if (/^severity\s*:/i.test(line)) {
        const value = line.replace(/^severity\s*:/i, "").trim();
        currentRisk.severity =
          value === "High" || value === "Low" || value === "Medium" ? value : "Medium";
        continue;
      }

      if (/^owner\s*:/i.test(line)) {
        currentRisk.owner = line.replace(/^owner\s*:/i, "").trim() || null;
        continue;
      }

      if (/^mitigation\s*:/i.test(line)) {
        currentRisk.mitigation = line.replace(/^mitigation\s*:/i, "").trim() || "None discussed.";
      }
    }

    if (currentRisk) {
      items.push(currentRisk);
    }

    return items;
  })();

  const raw_summary = (sections.summary ?? sections.raw_summary ?? [])
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    speaker_key_points,
    action_items,
    key_decisions,
    follow_up_activities,
    risk_analysis,
    raw_summary,
  };
}

export function parseTranscriptInsightResponse(rawContent: string): unknown {
  const cleaned = cleanModelText(rawContent);

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        // fall through to legacy parser
      }
    }

    return parseLegacyTranscriptInsight(cleaned);
  }
}
