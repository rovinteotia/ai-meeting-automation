import { describe, expect, it } from "vitest";

import { aggregateProjects } from "./project-aggregator";
import type { Project } from "@/features/projects/types";

function makeProject(overrides: Partial<Project> & Pick<Project, "id" | "name">): Project {
  return {
    id: overrides.id,
    name: overrides.name,
    source: "teams-chat",
    confidence: overrides.confidence ?? 80,
    classification: overrides.classification ?? "project",
    health: overrides.health ?? "on-track",
    summary: overrides.summary ?? `${overrides.name} summary`,
    contextSummary: overrides.contextSummary ?? "",
    keyCapabilities: overrides.keyCapabilities ?? [],
    techStack: overrides.techStack ?? [],
    stakeholders: overrides.stakeholders ?? [],
    businessOutcomes: overrides.businessOutcomes ?? [],
    knowledgeSources: overrides.knowledgeSources ?? [],
    objectives: overrides.objectives ?? [],
    currentWork: overrides.currentWork ?? [],
    recentHighlights: overrides.recentHighlights ?? [],
    nextSteps: overrides.nextSteps ?? [],
    blockers: overrides.blockers ?? [],
    participants: overrides.participants ?? [],
    signals: overrides.signals ?? [],
    sourceChatIds: overrides.sourceChatIds ?? [overrides.id],
    sourceChatTitles: overrides.sourceChatTitles ?? [overrides.name],
    projectOwner: overrides.projectOwner ?? null,
    messageWindow: overrides.messageWindow ?? {
      messageCount: 1,
      firstMessageAt: "2026-05-20T10:00:00Z",
      lastMessageAt: "2026-05-20T10:00:00Z",
    },
    createdDateTime: overrides.createdDateTime ?? null,
    lastUpdatedDateTime: overrides.lastUpdatedDateTime ?? null,
    webUrl: overrides.webUrl ?? null,
  };
}

describe("project aggregation", () => {
  it("merges Teams chats that represent the same canonical project", () => {
    const projects = aggregateProjects([
      makeProject({
        id: "chat-1",
        name: "Team - UKG - Agentic AI",
        participants: ["Achman Saxena", "Pankaj Kumar"],
        currentWork: ["Build agentic AI workflow"],
      }),
      makeProject({
        id: "chat-2",
        name: "AgenticAi Team Daily Sync - New Invite",
        participants: ["Achman Saxena", "Prayag Dutta"],
        blockers: ["Waiting on API access"],
      }),
      makeProject({
        id: "chat-3",
        name: "Data & AI Team",
        participants: ["Achman Saxena"],
      }),
    ]);

    expect(projects).toHaveLength(2);
    expect(projects[0]).toMatchObject({
      id: "ukg-agentic-ai",
      name: "UKG - Agentic AI",
      sourceChatIds: ["chat-1", "chat-2"],
    });
    expect(projects[0].participants).toEqual([
      "Achman Saxena",
      "Pankaj Kumar",
      "Prayag Dutta",
    ]);
    expect(projects[0].blockers).toEqual(["Waiting on API access"]);
  });

  it("uses the same matching rules for arbitrary project names", () => {
    const projects = aggregateProjects([
      makeProject({
        id: "chat-a",
        name: "Team - Payroll Modernization",
        currentWork: ["Migrate payroll approvals"],
      }),
      makeProject({
        id: "chat-b",
        name: "Payroll Modernization Daily Sync",
        nextSteps: ["Complete UAT sign-off"],
      }),
      makeProject({
        id: "chat-c",
        name: "Benefits Portal Launch",
      }),
    ]);

    expect(projects).toHaveLength(2);
    expect(projects[0]).toMatchObject({
      id: "payroll-modernization",
      name: "Payroll Modernization",
      sourceChatIds: ["chat-a", "chat-b"],
    });
    expect(projects[0].nextSteps).toEqual(["Complete UAT sign-off"]);
    expect(projects[1]).toMatchObject({
      id: "benefits-portal-launch",
      name: "Benefits Portal Launch",
      sourceChatIds: ["chat-c"],
    });
  });
});
