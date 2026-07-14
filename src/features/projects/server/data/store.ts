import "server-only";

import type { Project } from "@/features/projects/types";

export type ProjectRow = {
  chat_id: string;
  chat_last_updated_at: string | null;
  analysis_version: number;
  project_json: Project;
};

export async function getBatchStoredProjectInsights(
  chatIds: string[]
): Promise<Map<string, ProjectRow>> {
  return new Map();
}

export async function getStoredProjectInsight(
  chatId: string
): Promise<ProjectRow | null> {
  return null;
}

export async function storeProjectInsight(project: Project): Promise<void> {
  // no-op
}
