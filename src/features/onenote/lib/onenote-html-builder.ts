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

/** Formats a YYYY-MM-DD date as "01 June" */
function formatWeekDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const dd = String(date.getDate()).padStart(2, "0");
  const monthName = date.toLocaleString("en-US", { month: "long" });
  return `${dd} ${monthName}`;
}

export function buildWeekSummaryPageHtml(
  weekName: string,
  meetings: OutlookEvent[],
  insight: MeetingTranscriptInsight | null,
  start: string,
  end: string
): string {

  let html = `<h1>${escapeHtml(weekName)}</h1>`;

  // Date range line: "01 June to 05 June"
  const dateRange = `${formatWeekDate(start)} to ${formatWeekDate(end)}`;
  html += `<p style="color:#555;font-size:13px;margin-top:4px;margin-bottom:12px;">${escapeHtml(dateRange)}</p>`;

  if (!insight) {
    html += `<p><em>No transcript available for this period. Enable meeting recording and transcription in Microsoft Teams to generate AI summaries.</em></p>`;
    return html;
  }

  html += `<h2 style="font-size:18px;font-weight:bold;margin-top:16px;margin-bottom:4px;">Summary</h2>`;
  html += insight.raw_summary
    ? `<div>${convertMarkdownToHtml(insight.raw_summary)}</div>`
    : `<p><em>No summary identified.</em></p>`;

  html += `<h2 style="font-size:18px;font-weight:bold;margin-top:16px;margin-bottom:4px;">Action Items</h2>`;
  if (insight.action_items?.length > 0) {
    html += `<ul>`;
    for (const ai of insight.action_items) {
      const owner = ai.owner ? ` (${escapeHtml(ai.owner)})` : "";
      const deadline = ai.deadline_text ? ` - <em>Due: ${escapeHtml(ai.deadline_text)}</em>` : "";
      html += `<li>${convertMarkdownToHtml(ai.task)}${owner}${deadline}</li>`;
      if (ai.notes) html += `<br /><em>Notes:</em> ${convertMarkdownToHtml(ai.notes)}`;
    }
    html += `</ul>`;
  } else {
    html += `<p><em>No action items identified.</em></p>`;
  }

  html += `<h2 style="font-size:18px;font-weight:bold;margin-top:16px;margin-bottom:4px;">Risk Items</h2>`;
  if (insight.risk_analysis?.length > 0) {
    html += `<ul>`;
    for (const ra of insight.risk_analysis) {
      html += `<li><strong>[${escapeHtml(ra.severity)}]</strong> ${convertMarkdownToHtml(ra.risk)}`;
      if (ra.mitigation) html += `<br /><em>Mitigation:</em> ${convertMarkdownToHtml(ra.mitigation)}`;
      html += `</li>`;
    }
    html += `</ul>`;
  } else {
    html += `<p><em>No risk items identified.</em></p>`;
  }

  html += `<h2 style="font-size:18px;font-weight:bold;margin-top:16px;margin-bottom:4px;">Decision Items</h2>`;
  if (insight.key_decisions?.length > 0) {
    html += `<ul>`;
    for (const kd of insight.key_decisions) {
      html += `<li>${convertMarkdownToHtml(kd.decision)}</li>`;
    }
    html += `</ul>`;
  } else {
    html += `<p><em>No decision items identified.</em></p>`;
  }

  html += `<h2 style="font-size:18px;font-weight:bold;margin-top:16px;margin-bottom:4px;">Follow Up Activities</h2>`;
  if (insight.follow_up_activities?.length > 0) {
    html += `<ul>`;
    for (const fa of insight.follow_up_activities) {
      const owner = fa.owner ? ` (${escapeHtml(fa.owner)})` : "";
      html += `<li>${convertMarkdownToHtml(fa.activity)}${owner}</li>`;
    }
    html += `</ul>`;
  } else {
    html += `<p><em>No follow up activities identified.</em></p>`;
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
