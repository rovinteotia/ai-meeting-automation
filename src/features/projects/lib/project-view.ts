import type { Project } from "@/features/projects/types";


export function isFallbackProjectSummary(summary: string): boolean {
  const normalizedSummary = summary.trim().toLocaleLowerCase();

  return (
    (normalizedSummary.startsWith("recent chat activity suggests active delivery work around") &&
      normalizedSummary.includes("this project was identified using deterministic activity signals")) ||
    normalizedSummary === "no detailed project summary could be derived from the recent chat activity."
  );
}

function normalizeProjectManagerName(projectOwner?: string | null): string | null {
  const normalizedOwner = projectOwner?.replace(/\s*\(Project Manager\)\s*$/i, "").trim();
  return normalizedOwner ? normalizedOwner : null;
}

export function getParticipantDisplayValues(project: Project): string[] {
  const projectManagerName = normalizeProjectManagerName(project.projectOwner);
  if (!projectManagerName) {
    return project.participants;
  }

  const managerLabel = `${projectManagerName} (Project Manager)`;
  let managerFound = false;

  const participants = project.participants.map((participant) => {
    const normalizedParticipant = participant
      .replace(/\s*\(Project Manager\)\s*$/i, "")
      .trim()
      .toLocaleLowerCase();

    if (normalizedParticipant === projectManagerName.toLocaleLowerCase()) {
      managerFound = true;
      return managerLabel;
    }

    return participant;
  });

  if (!managerFound) {
    return [managerLabel, ...participants];
  }

  return participants;
}

export function getProjectDetailSections(project: Project): { title: string; values: string[] }[] {
  return [
    { title: "Current work", values: project.currentWork },
    { title: "Next steps", values: project.nextSteps },
    { title: "Blockers", values: project.blockers },
    { title: "Recent highlights", values: project.recentHighlights },
    { title: "Objectives", values: project.objectives },
    { title: "Business outcomes", values: project.businessOutcomes },
  ].filter((section) => section.values.length > 0);
}

export function getProjectMetadataSections(project: Project): { label: string; values: string[] }[] {
  return [
    { label: "Key capabilities", values: project.keyCapabilities },
    { label: "Tech stack", values: project.techStack },
    { label: "Stakeholders", values: project.stakeholders },
  ].filter((section) => section.values.length > 0);
}

export function getRecentTeamsSignals(project: Project): string[] {
  const signalValues = project.signals.map((signal) =>
    signal.detail ? `${signal.label}: ${signal.detail}` : signal.label
  );

  if (signalValues.length > 0) {
    return signalValues;
  }

  const chatCount = project.sourceChatIds.length || project.sourceChatTitles.length || 1;
  return [`This project is linked to ${chatCount} Teams chat${chatCount === 1 ? "" : "s"}.`];
}


