import { marked } from "marked";
import type { OutlookEvent, MeetingTranscriptInsight } from "@/features/meetings/types";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildOneNoteHtmlPage(
  title: string,
  bodyHtml: string
): string {
  const safeTitle = escapeHtml(title);
  const createdAt = new Date().toISOString();

  return [
    "<!DOCTYPE html>",
    "<html>",
    "<head>",
    `  <title>${safeTitle}</title>`,
    `  <meta name="created" content="${createdAt}" />`,
    "</head>",
    "<body>",
    bodyHtml,
    "</body>",
    "</html>",
  ].join("\n");
}

export function buildWeekSummaryPageHtml(
  weekName: string,
  meetings: OutlookEvent[],
  insight: MeetingTranscriptInsight | null,
  start: string,
  end: string,
  reportingMonthLabel?: string
): string {
  const monthName = new Date(start).toLocaleString("en-US", { month: "long" });
  const headingLabel = reportingMonthLabel ?? monthName;
  let html = `<h1>${escapeHtml(weekName)} - ${escapeHtml(headingLabel)}</h1>`;
  // Note: Reporting window and Meetings summarised lines intentionally removed

  if (!insight) {
    html += `<p><em>No transcript available for this period. Enable meeting recording and transcription in Microsoft Teams to generate AI summaries.</em></p>`;
    return html;
  }

  if (insight.raw_summary) {
    html += `<h2 style="font-size:18px;font-weight:bold;margin-top:16px;margin-bottom:4px;">Executive Summary</h2>`;
    html += `<div>${convertMarkdownToHtml(insight.raw_summary)}</div>`;
  }

  if (insight.speaker_key_points?.length > 0) {
    html += `<h2 style="font-size:18px;font-weight:bold;margin-top:16px;margin-bottom:4px;">Speaker Key Points</h2><ul>`;
    for (const kp of insight.speaker_key_points) {
      html += `<li><strong>${escapeHtml(kp.speaker)}:</strong> ${convertMarkdownToHtml(kp.point)}</li>`;
    }
    html += `</ul>`;
  }

  if (insight.action_items?.length > 0) {
    html += `<h2 style="font-size:18px;font-weight:bold;margin-top:16px;margin-bottom:4px;">Action Items</h2><ul>`;
    for (const ai of insight.action_items) {
      const owner = ai.owner ? ` (${escapeHtml(ai.owner)})` : "";
      const deadline = ai.deadline_text ? ` - <em>Due: ${escapeHtml(ai.deadline_text)}</em>` : "";
      html += `<li>${convertMarkdownToHtml(ai.task)}${owner}${deadline}</li>`;
      if (ai.notes) html += `<br /><em>Notes:</em> ${convertMarkdownToHtml(ai.notes)}`;
    }
    html += `</ul>`;
  }

  if (insight.key_decisions?.length > 0) {
    html += `<h2 style="font-size:18px;font-weight:bold;margin-top:16px;margin-bottom:4px;">Key Decisions</h2><ul>`;
    for (const kd of insight.key_decisions) {
      html += `<li>${convertMarkdownToHtml(kd.decision)}</li>`;
    }
    html += `</ul>`;
  }

  if (insight.risk_analysis?.length > 0) {
    html += `<h2 style="font-size:18px;font-weight:bold;margin-top:16px;margin-bottom:4px;">Risk Items</h2><ul>`;
    for (const ra of insight.risk_analysis) {
      html += `<li><strong>[${escapeHtml(ra.severity)}]</strong> ${convertMarkdownToHtml(ra.risk)}`;
      if (ra.mitigation) html += `<br /><em>Mitigation:</em> ${convertMarkdownToHtml(ra.mitigation)}`;
      html += `</li>`;
    }
    html += `</ul>`;
  }

  if (insight.follow_up_activities?.length > 0) {
    html += `<h2 style="font-size:18px;font-weight:bold;margin-top:16px;margin-bottom:4px;">Follow-up Activities</h2><ul>`;
    for (const fa of insight.follow_up_activities) {
      const owner = fa.owner ? ` (${escapeHtml(fa.owner)})` : "";
      html += `<li>${convertMarkdownToHtml(fa.activity)}${owner}</li>`;
    }
    html += `</ul>`;
  }

  return html;
}

function convertMarkdownToHtml(text: string): string {
  if (!text) return "";
  try {
    const result = marked.parseInline(text);
    return typeof result === "string" ? result : "";
  } catch {
    return escapeHtml(text);
  }
}
