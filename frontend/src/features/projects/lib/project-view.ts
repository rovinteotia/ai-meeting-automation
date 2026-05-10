import type { Project } from "@/features/projects/project.types";

const DISPLAY_LOCALE = "en-US";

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

function formatProjectDate(dateValue?: string | null): string {
  if (!dateValue) return "Not available";

  const parsedDate = new Date(dateValue);
  if (Number.isNaN(parsedDate.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsedDate);
}
