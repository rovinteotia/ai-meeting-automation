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

  let html = `<h1 style="font-size:24px;font-weight:bold;margin-bottom:4px;">${escapeHtml(weekName)}</h1>`;

  // Date range line: "01 June to 05 June"
  const dateRange = `${formatWeekDate(start)} to ${formatWeekDate(end)}`;
  html += `<p style="color:#64748b;font-size:13px;margin-top:0px;margin-bottom:24px;">${escapeHtml(dateRange)}</p>`;

  if (!insight) {
    html += `<p style="color:#64748b;"><em>No transcript available for this period. Enable meeting recording and transcription in Microsoft Teams to generate AI summaries.</em></p>`;
    return html;
  }

  function buildCard(iconHtml: string, contentHtml: string, bg: string = "#f8fafc", border: string = "#e2e8f0"): string {
    return `
      <div style="border: 1px solid ${border}; border-radius: 12px; background-color: ${bg}; padding: 16px; margin-bottom: 12px;">
        <table style="border-collapse: collapse; width: 100%; border: none;">
          <tr>
            ${iconHtml ? `<td style="vertical-align: top; padding-right: 12px; width: 24px; border: none;">${iconHtml}</td>` : ""}
            <td style="vertical-align: top; color: #334155; line-height: 1.6; font-size: 14px; border: none;">
              ${contentHtml}
            </td>
          </tr>
        </table>
      </div>
    `;
  }

  html += `<h2 style="font-size:18px;font-weight:bold;margin-top:24px;margin-bottom:16px;color:#0f172a;">Summary</h2>`;
  html += insight.raw_summary
    ? `<div style="color:#334155;font-size:14px;line-height:1.7;margin-bottom:24px;">${convertMarkdownToHtml(insight.raw_summary)}</div>`
    : `<p style="color:#64748b;font-size:14px;margin-bottom:24px;"><em>No summary identified.</em></p>`;

  html += `<h2 style="font-size:18px;font-weight:bold;margin-top:24px;margin-bottom:16px;color:#0f172a;">Decision Items</h2>`;
  if (insight.key_decisions?.length > 0) {
    for (const kd of insight.key_decisions) {
      const icon = `<span style="color: #059669; font-weight: bold; font-size: 16px;">&#10003;</span>`;
      const text = convertMarkdownToHtml(kd.decision);
      html += buildCard(icon, text);
    }
  } else {
    html += `<p style="color:#64748b;font-size:14px;"><em>No decision items identified.</em></p>`;
  }

  html += `<h2 style="font-size:18px;font-weight:bold;margin-top:24px;margin-bottom:16px;color:#0f172a;">Action Items</h2>`;
  if (insight.action_items?.length > 0) {
    for (const ai of insight.action_items) {
      let content = `<div style="font-weight:600;color:#0f172a;margin-bottom:8px;">${convertMarkdownToHtml(ai.task)}</div>`;
      const owner = ai.owner ? `Owner: ${escapeHtml(ai.owner)}` : "Owner: Unassigned";
      const deadline = ai.deadline_text ? `Deadline: ${escapeHtml(ai.deadline_text)}` : ai.deadline_iso ? `Deadline: ${escapeHtml(ai.deadline_iso)}` : "Deadline: Not specified";
      content += `<div style="color:#64748b;font-size:12px;margin-bottom:8px;">&#128100; ${owner} &nbsp;&nbsp;|&nbsp;&nbsp; &#128197; ${deadline}</div>`;
      if (ai.notes) content += `<div style="color:#475569;margin-top:8px;">${convertMarkdownToHtml(ai.notes)}</div>`;
      html += buildCard("", content);
    }
  } else {
    html += `<p style="color:#64748b;font-size:14px;"><em>No action items identified.</em></p>`;
  }

  html += `<h2 style="font-size:18px;font-weight:bold;margin-top:24px;margin-bottom:16px;color:#0f172a;">Risk Items</h2>`;
  if (insight.risk_analysis?.length > 0) {
    for (const ra of insight.risk_analysis) {
      const icon = `<span style="color: #d97706; font-size: 16px;">&#9888;</span>`;
      let content = `<div style="font-weight:600;color:#0f172a;margin-bottom:8px;">${convertMarkdownToHtml(ra.risk)}</div>`;
      const owner = ra.owner ? `Owner: ${escapeHtml(ra.owner)}` : "Owner: Unassigned";
      content += `<div style="color:#64748b;font-size:12px;margin-bottom:8px;">Severity: ${escapeHtml(ra.severity)} &nbsp;&nbsp;|&nbsp;&nbsp; &#128100; ${owner}</div>`;
      if (ra.mitigation) content += `<div style="color:#475569;margin-top:8px;"><strong>Mitigation:</strong> ${convertMarkdownToHtml(ra.mitigation)}</div>`;
      html += buildCard(icon, content, "#fffbeb", "#fde68a");
    }
  } else {
    html += `<p style="color:#64748b;font-size:14px;"><em>No risk items identified.</em></p>`;
  }

  html += `<h2 style="font-size:18px;font-weight:bold;margin-top:24px;margin-bottom:16px;color:#0f172a;">Follow Up Activities</h2>`;
  if (insight.follow_up_activities?.length > 0) {
    for (const fa of insight.follow_up_activities) {
      let content = `<div style="font-weight:600;color:#0f172a;margin-bottom:8px;">${convertMarkdownToHtml(fa.activity)}</div>`;
      const owner = fa.owner ? `Owner: ${escapeHtml(fa.owner)}` : "Owner: Unassigned";
      const deadline = fa.deadline_text ? `Timeline: ${escapeHtml(fa.deadline_text)}` : fa.deadline_iso ? `Timeline: ${escapeHtml(fa.deadline_iso)}` : "Timeline: Not specified";
      content += `<div style="color:#64748b;font-size:12px;">&#128100; ${owner} &nbsp;&nbsp;|&nbsp;&nbsp; &#128197; ${deadline}</div>`;
      html += buildCard("", content);
    }
  } else {
    html += `<p style="color:#64748b;font-size:14px;"><em>No follow up activities identified.</em></p>`;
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
