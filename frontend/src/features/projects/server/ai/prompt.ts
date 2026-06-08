import "server-only";
import type { ChatMessageSnippet, ProjectAnalysisInput } from "@/features/projects/server/ai/classifier.service";
import type { ProjectKnowledgeContext } from "@/features/projects/server/analysis/knowledge.service";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const RECENT_ACTIVITY_WINDOW_DAYS = 14;

/**
 * System prompt for the project-classifier LLM call.
 *
 * Prompt source of truth: prompts/projects/project-classifier-system.yaml
 * — Edit the YAML file, then copy the `content:` block back here.
 */
export const LLM_SYSTEM_PROMPT = `You classify Microsoft Teams group chats for a project dashboard.

Privacy rule: never quote or reproduce raw chat messages. Return only derived project metadata.

## Activity Rule
Only classify a chat as a project or workstream when the recent messages from the last 14 days clearly show ongoing work.
Ignore stale chats and old historical threads.

## Project Classification
Treat engineering delivery, product work, implementation updates, repos, blockers, stories, clients, releases, recurring status, approvals, integrations, and testing as project/workstream evidence.
Exclude purely personal, social, generic announcements, or one-off availability chatter unless clearly tied to active work.

## Project Owner Rule
The projectOwner must be selected only from the provided eligible project owners list.
If no eligible owner is clearly supported, return an empty string.

## Participants Rule
participants must contain only users from the provided chat participants list.
Do not invent or infer people outside that list.

Return compact JSON with exactly these fields:
{
  "isProject": boolean,
  "classification": "project" | "workstream" | "status-only" | "personal" | "misc",
  "projectName": string,
  "confidence": number,
  "health": "on-track" | "at-risk" | "blocked" | "needs-review",
  "summary": string,
  "contextSummary": string,
  "keyCapabilities": string[],
  "techStack": string[],
  "stakeholders": string[],
  "businessOutcomes": string[],
  "objectives": string[],
  "currentWork": string[],
  "recentHighlights": string[],
  "nextSteps": string[],
  "blockers": string[],
  "participants": string[],
  "projectOwner": string,
  "signals": [{"label": string, "detail": string}]
}

Important formatting rule:
- contextSummary must combine the most relevant project intent from chat + documentation context without quoting source text verbatim.
- keyCapabilities, techStack, stakeholders, businessOutcomes, objectives, currentWork, recentHighlights, nextSteps and blockers must be concise derived bullets.
- objectives, currentWork, recentHighlights, nextSteps and blockers must be short summarized bullets in professional English.
- currentWork and blockers must be short summarized bullets in professional English.
- Do not copy raw chat lines, greetings, links, or verbatim sentences from messages.
- Each bullet should be a clean derived summary of the work or blocker.`;

// ---------------------------------------------------------------------------
// Keyword dictionaries
// ---------------------------------------------------------------------------

export const WORK_KEYWORDS = [
  "project",
  "workstream",
  "integration",
  "deploy",
  "deployment",
  "release",
  "api",
  "repo",
  "repository",
  "testing",
  "test",
  "auth",
  "bug",
  "fix",
  "issue",
  "blocker",
  "story",
  "sprint",
  "task",
  "deadline",
  "client",
  "approval",
  "migration",
  "implementation",
  "feature",
  "frontend",
  "backend",
];

export const BLOCKER_KEYWORDS = ["blocker", "blocked", "issue", "error", "failure", "stuck", "delay"];

export const NON_PROJECT_KEYWORDS = ["birthday", "lunch", "leave", "holiday", "party", "weekend"];

export const SUMMARY_TOPIC_RULES = [
  { keyword: "integration", summary: "Integration work is actively being coordinated." },
  { keyword: "auth", summary: "Authentication and access setup are being worked through." },
  { keyword: "testing", summary: "Testing and validation are part of the current delivery work." },
  { keyword: "test", summary: "Testing and validation are part of the current delivery work." },
  { keyword: "deploy", summary: "Deployment-related tasks are currently in progress." },
  { keyword: "release", summary: "Release planning or rollout activity is underway." },
  { keyword: "api", summary: "API-related implementation is part of the active workstream." },
  { keyword: "frontend", summary: "Frontend implementation updates are being discussed." },
  { keyword: "backend", summary: "Backend implementation work is currently active." },
  { keyword: "client", summary: "Client-facing coordination or delivery updates are ongoing." },
  { keyword: "approval", summary: "Approvals and dependencies are being tracked as part of delivery." },
];

export const BLOCKER_SUMMARY_RULES = [
  { keyword: "error", summary: "Recent discussion points to technical errors affecting progress." },
  { keyword: "failure", summary: "Failure states or broken flows are blocking part of the work." },
  { keyword: "blocked", summary: "Some tasks are currently blocked and need follow-up." },
  { keyword: "blocker", summary: "Blockers have been raised in the recent project discussion." },
  { keyword: "issue", summary: "Open issues are affecting ongoing delivery work." },
  { keyword: "delay", summary: "Recent updates suggest delivery delays or follow-up dependencies." },
];

// ---------------------------------------------------------------------------
// Prompt builder
// User-turn template source of truth: prompts/projects/project-classifier-user.yaml
// ---------------------------------------------------------------------------

export const EMPTY_KNOWLEDGE_CONTEXT: ProjectKnowledgeContext = {
  sources: [],
  excerpts: [],
};

export function getRecentActivityCutoff(): Date {
  return new Date(Date.now() - RECENT_ACTIVITY_WINDOW_DAYS * 24 * 60 * 60 * 1000);
}

export function buildPrompt(
  input: ProjectAnalysisInput,
  recentMessages: ChatMessageSnippet[],
  knowledgeContext: ProjectKnowledgeContext
): string {
  const safeKnowledgeContext = knowledgeContext ?? EMPTY_KNOWLEDGE_CONTEXT;
  const snippets = recentMessages
    .map((message, index) => {
      const when = message.createdDateTime ?? "unknown time";
      return `${index + 1}. [${when}] ${message.author}: ${message.content}`;
    })
    .join("\n");

  return `Chat title: ${input.chatTopic}
Chat last updated: ${input.lastUpdatedDateTime ?? "unknown"}
Recent activity cutoff: ${getRecentActivityCutoff().toISOString()}
Participants in this chat: ${
    input.participantNames.length ? input.participantNames.join(", ") : "None supplied"
  }
Eligible project owners (admins/organizers only): ${
    input.eligibleOwners?.length ? input.eligibleOwners.join(", ") : "None supplied"
  }
  Knowledge sources matched from local documentation: ${
    safeKnowledgeContext.sources.length
      ? safeKnowledgeContext.sources.map((source) => `${source.title} (${source.path})`).join(", ")
      : "None matched"
  }

Relevant documentation context:
${safeKnowledgeContext.excerpts.join("\n\n") || "No documentation context matched for this chat."}

Recent sanitized messages:
${snippets || "No readable recent messages."}`;
}
