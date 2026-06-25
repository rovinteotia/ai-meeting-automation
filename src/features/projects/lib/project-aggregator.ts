import type { Project } from "@/features/projects/types";
import { normalizeStoredProject } from "@/features/projects/lib/project-normalizer";
import { isFallbackProjectSummary } from "@/features/projects/lib/project-view";
import {
  PROJECT_NAME_STOP_WORDS,
  DISPLAY_NAME_STOP_PHRASES,
  normalizeName,
  slugify,
  dedupeStrings,
  getAnalysisDerivedValues,
  mergeSignals,
  getMergedMessageWindow,
} from "./project-aggregator-utils";

type ProjectCluster = {
  projects: Project[];
  tokens: Set<string>;
};

function getProjectTokens(project: Project): Set<string> {
  const normalizedName = normalizeName(project.name).toLocaleLowerCase();
  const tokens = normalizedName
    .split(/[^a-z0-9]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && !PROJECT_NAME_STOP_WORDS.has(token));

  return new Set(tokens);
}

function getClusterScore(cluster: ProjectCluster, projectTokens: Set<string>): number {
  if (projectTokens.size === 0 || cluster.tokens.size === 0) {
    return 0;
  }

  const intersection = [...projectTokens].filter((token) => cluster.tokens.has(token));
  const smallerTokenCount = Math.min(projectTokens.size, cluster.tokens.size);
  const union = new Set([...projectTokens, ...cluster.tokens]);
  const jaccard = intersection.length / union.size;

  if (intersection.length >= 2 && intersection.length === smallerTokenCount) {
    return 1;
  }

  if (jaccard >= 0.55) {
    return jaccard;
  }

  return 0;
}

function getBestDisplayName(projects: Project[]): string {
  const ranked = [...projects].sort((a, b) => {
    const aTokens = getProjectTokens(a).size;
    const bTokens = getProjectTokens(b).size;
    const aHasNoise = /daily|sync|invite/i.test(a.name) ? 1 : 0;
    const bHasNoise = /daily|sync|invite/i.test(b.name) ? 1 : 0;

    if (aHasNoise !== bHasNoise) return aHasNoise - bHasNoise;
    if (bTokens !== aTokens) return bTokens - aTokens;
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    return (b.lastUpdatedDateTime ?? "").localeCompare(a.lastUpdatedDateTime ?? "");
  });

  let displayName = ranked[0]?.name ?? "Project";
  for (const phrase of DISPLAY_NAME_STOP_PHRASES) {
    displayName = displayName.replace(phrase, " ");
  }

  displayName = displayName
    .replace(/\s*-\s*/g, " - ")
    .replace(/\s+/g, " ")
    .replace(/(?:^|\s)ai(?:\s|$)/gi, " AI ")
    .trim()
    .replace(/^-+\s*|\s*-+$/g, "");

  return displayName || ranked[0]?.name || "Project";
}

function getPrimaryProject(projects: Project[]): Project {
  return [...projects].sort((a, b) => {
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    return (b.lastUpdatedDateTime ?? "").localeCompare(a.lastUpdatedDateTime ?? "");
  })[0]!;
}

function mergeCluster(cluster: ProjectCluster): Project {
  const projects = cluster.projects;
  const primary = getPrimaryProject(projects);
  const displayName = getBestDisplayName(projects);
  const sourceChatIds = dedupeStrings(projects.flatMap((project) => project.sourceChatIds));
  const sourceChatTitles = dedupeStrings(projects.flatMap((project) => project.sourceChatTitles));
  const projectOwner = projects.find((project) => project.projectOwner)?.projectOwner ?? null;

  return normalizeStoredProject({
    ...primary,
    id: slugify(displayName),
    name: displayName,
    confidence: Math.max(...projects.map((project) => project.confidence)),
    classification: projects.some((project) => project.classification === "project")
      ? "project"
      : "workstream",
    summary: primary.summary,
    contextSummary: primary.contextSummary,
    keyCapabilities: dedupeStrings(
      projects.flatMap((project) => getAnalysisDerivedValues(project, project.keyCapabilities)),
      8
    ),
    techStack: dedupeStrings(
      projects.flatMap((project) => getAnalysisDerivedValues(project, project.techStack)),
      10
    ),
    stakeholders: dedupeStrings(
      projects.flatMap((project) => getAnalysisDerivedValues(project, project.stakeholders)),
      10
    ),
    businessOutcomes: dedupeStrings(
      projects.flatMap((project) => getAnalysisDerivedValues(project, project.businessOutcomes)),
      8
    ),
    knowledgeSources: projects.flatMap((project) =>
      isFallbackProjectSummary(project.summary) ? [] : project.knowledgeSources
    ),
    objectives: dedupeStrings(projects.flatMap((project) => project.objectives), 6),
    currentWork: dedupeStrings(projects.flatMap((project) => project.currentWork), 8),
    recentHighlights: dedupeStrings(projects.flatMap((project) => project.recentHighlights), 6),
    nextSteps: dedupeStrings(projects.flatMap((project) => project.nextSteps), 8),
    blockers: dedupeStrings(projects.flatMap((project) => project.blockers), 6),
    participants: dedupeStrings(projects.flatMap((project) => project.participants), 30),
    signals: mergeSignals(projects, sourceChatIds.length),
    sourceChatIds,
    sourceChatTitles,
    projectOwner,
    messageWindow: getMergedMessageWindow(projects),
    createdDateTime: dedupeStrings(
      projects.flatMap((project) => project.createdDateTime ?? [])
    ).sort()[0] ?? null,
    lastUpdatedDateTime: dedupeStrings(
      projects.flatMap((project) => project.lastUpdatedDateTime ?? [])
    ).sort().at(-1) ?? null,
    webUrl: primary.webUrl,
  });
}

export function aggregateProjects(projects: Project[]): Project[] {
  const clusters: ProjectCluster[] = [];

  for (const project of projects) {
    const tokens = getProjectTokens(project);
    const matchingCluster = clusters.find((cluster) => getClusterScore(cluster, tokens) > 0);

    if (matchingCluster) {
      matchingCluster.projects.push(project);
      tokens.forEach((token) => matchingCluster.tokens.add(token));
      continue;
    }

    clusters.push({ projects: [project], tokens });
  }

  const seenIds = new Map<string, number>();

  return clusters.map((cluster) => {
    const project = mergeCluster(cluster);
    const count = seenIds.get(project.id) ?? 0;
    seenIds.set(project.id, count + 1);

    if (count === 0) {
      return project;
    }

    return normalizeStoredProject({
      ...project,
      id: `${project.id}-${count + 1}`,
    });
  });
}

export function isProjectMatch(project: Project, projectId: string): boolean {
  const normalizedProjectId = decodeURIComponent(projectId).trim().toLocaleLowerCase();

  return (
    project.id.toLocaleLowerCase() === normalizedProjectId ||
    project.name.toLocaleLowerCase() === normalizedProjectId ||
    project.sourceChatIds.some((chatId) => chatId.toLocaleLowerCase() === normalizedProjectId)
  );
}
