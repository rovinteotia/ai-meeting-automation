/**
 * Shared utilities for building Markdown strings from meeting transcripts and insights.
 */

import type { MeetingTranscriptInsight } from "@/features/meetings/types";

/**
 * Builds a structured Markdown summary of meeting insights.
 */
export function buildInsightMarkdown(
  subject: string,
  startTime: string,
  insight: MeetingTranscriptInsight
): string {
  const date = new Date(startTime).toLocaleString("en-US", {
    dateStyle: "long",
    timeStyle: "short",
  });

  let md = `# Meeting Summary: ${subject}\n\n`;
  md += `**Date:** ${date}\n\n`;
  md += `---\n\n`;

  // 1. Executive Summary
  if (insight.raw_summary) {
    md += `## Executive Summary\n${insight.raw_summary}\n\n`;
  }

  // 2. Speaker Key Points
  if (insight.speaker_key_points?.length > 0) {
    md += `## Speaker Key Points\n`;
    insight.speaker_key_points.forEach((kp) => {
      md += `- **${kp.speaker}:** ${kp.point}\n`;
    });
    md += `\n`;
  }

  // 3. Action Items
  if (insight.action_items?.length > 0) {
    md += `## Action Items\n`;
    insight.action_items.forEach((ai) => {
      const owner = ai.owner ? ` (**${ai.owner}**)` : "";
      const deadline = ai.deadline_text ? ` - _Due: ${ai.deadline_text}_` : "";
      md += `- ${ai.task}${owner}${deadline}\n`;
      if (ai.notes) md += `  - _Notes:_ ${ai.notes}\n`;
    });
    md += `\n`;
  }

  // 4. Key Decisions
  if (insight.key_decisions?.length > 0) {
    md += `## Key Decisions\n`;
    insight.key_decisions.forEach((kd) => {
      md += `- ${kd.decision}\n`;
    });
    md += `\n`;
  }

  // 5. Risk Items
  if (insight.risk_analysis?.length > 0) {
    md += `## Risk Items\n`;
    insight.risk_analysis.forEach((ra) => {
      md += `- **[${ra.severity}]** ${ra.risk}\n`;
      if (ra.mitigation) md += `  - _Mitigation:_ ${ra.mitigation}\n`;
    });
    md += `\n`;
  }

  // 6. Follow-up Activities
  if (insight.follow_up_activities?.length > 0) {
    md += `## Follow-up Activities\n`;
    insight.follow_up_activities.forEach((fa) => {
      const owner = fa.owner ? ` (**${fa.owner}**)` : "";
      md += `- ${fa.activity}${owner}\n`;
    });
    md += `\n`;
  }

  return md;
}

/**
 * Builds a Markdown file of raw transcript lines for OneDrive archival.
 */
export function buildRawTranscriptMarkdown(
  subject: string,
  startTime: string,
  rawTranscript: string
): string {
  const lines = rawTranscript.split(/\r?\n/).filter(Boolean);
  const date = new Date(startTime).toLocaleString("en-US", {
    dateStyle: "long",
    timeStyle: "short",
  });

  let md = `# Raw Transcript: ${subject}\n\n`;
  md += `**Date:** ${date}\n\n`;
  md += `---\n\n`;

  if (lines.length === 0) {
    md += `_No transcript content available._\n`;
  } else {
    for (const line of lines) {
      md += `${line}\n\n`;
    }
  }

  return md;
}

/**
 * Builds a Markdown file for an individual task for OneDrive archival.
 * 
 * @param task - The task object from the database
 * @returns A formatted Markdown string
 */
export function buildTaskMarkdown(task: {
  task: string;
  owner: string | null;
  deadlineText: string | null;
  meetingSubject: string;
  meetingDate: string;
  notes: string | null;
  status?: string;
}): string {
  const date = task.meetingDate ? new Date(task.meetingDate).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" }) : "N/A";

  let md = `# Task: ${task.task}\n\n`;
  md += `**Meeting:** ${task.meetingSubject}  \n`;
  md += `**Meeting Date:** ${date}  \n`;
  md += `**Owner:** ${task.owner ?? "Unassigned"}  \n`;
  md += `**Status:** ${formatTaskStatus(task.status)}  \n`;
  md += `**Deadline:** ${task.deadlineText ?? "None"}\n\n`;
  md += `---\n\n`;

  if (task.notes) {
    md += `## Notes\n${task.notes}\n\n`;
  }

  return md;
}

function formatTaskStatus(status: string | undefined): string {
  if (!status) {
    return "Open";
  }

  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
