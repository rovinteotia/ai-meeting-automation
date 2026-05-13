import "server-only";

import type { Project } from "@/features/projects/types/project.types";
import { normalizeStoredProject } from "@/features/projects/lib/project-normalizer";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { PROJECT_ANALYSIS_VERSION } from "@/shared/config/schema-versions";

type ProjectRow = {
  chat_id: string;
  chat_last_updated_at: string | null;
  analysis_version: number;
  project_json: Project;
};

const PROJECT_INSIGHT_ANALYSIS_VERSION = PROJECT_ANALYSIS_VERSION;

/**
 * Batch-fetches all stored project insights for the given chat IDs in a single
 * Supabase query. Returns a Map keyed by chatId for O(1) lookup.
 */
export async function getBatchStoredProjectInsights(
  chatIds: string[]
): Promise<Map<string, ProjectRow>> {
  if (chatIds.length === 0) {
    return new Map();
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("project_insights")
    .select("chat_id, chat_last_updated_at, analysis_version, project_json")
    .in("chat_id", chatIds);

  if (error) {
    logErrorTrace("Failed to batch-load project insights from Supabase", error);
    return new Map();
  }

  return new Map(
    (data as ProjectRow[]).map((row) => [
      row.chat_id,
      { ...row, project_json: normalizeStoredProject(row.project_json) },
    ])
  );
}

export async function getAllStoredProjectInsights(): Promise<Project[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("project_insights")
    .select("project_json")
    .order("analyzed_at", { ascending: false });

  if (error) {
    logErrorTrace("Failed to load stored project insights from Supabase", error);
    return [];
  }

  return ((data ?? []) as Array<{ project_json: Project }>).map((row) =>
    normalizeStoredProject(row.project_json)
  );
}

export async function getStoredProjectInsight(
  chatId: string
): Promise<ProjectRow | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("project_insights")
    .select("chat_id, chat_last_updated_at, analysis_version, project_json")
    .eq("chat_id", chatId)
    .maybeSingle();

  if (error) {
    logErrorTrace("Failed to load stored project insight from Supabase", error, {
      chatId,
    });
    return null;
  }

  if (!data) {
    return null;
  }

  const row = data as ProjectRow;
  return {
    ...row,
    project_json: normalizeStoredProject(row.project_json),
  };
}

export async function storeProjectInsight(project: Project): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("project_insights").upsert(
    {
      chat_id: project.id,
      chat_last_updated_at: project.lastUpdatedDateTime ?? null,
      analysis_version: PROJECT_INSIGHT_ANALYSIS_VERSION,
      project_json: project,
      analyzed_at: new Date().toISOString(),
    },
    { onConflict: "chat_id" }
  );

  if (error) {
    throw error;
  }
}

