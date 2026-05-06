import "server-only";

import type { Project } from "@/features/projects/project.types";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";

type ProjectRow = {
  chat_id: string;
  chat_last_updated_at: string | null;
  analysis_version: number;
  project_json: Project;
};

const PROJECT_INSIGHT_ANALYSIS_VERSION = 5;

export function getStoredProjectInsight(
  chatId: string,
  chatLastUpdatedAt?: string | null
): Promise<Project | null> {
  return getProjectInsightByChatId(chatId).then((row) => {
    if (
      !row ||
      row.chat_last_updated_at !== (chatLastUpdatedAt ?? null) ||
      row.analysis_version !== PROJECT_INSIGHT_ANALYSIS_VERSION
    ) {
      return null;
    }

    return row.project_json;
  });
}

export function getLatestStoredProjectInsight(chatId: string): Promise<Project | null> {
  return getProjectInsightByChatId(chatId).then((row) => {
    if (!row || row.analysis_version !== PROJECT_INSIGHT_ANALYSIS_VERSION) {
      return null;
    }

    return row.project_json;
  });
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

async function getProjectInsightByChatId(chatId: string): Promise<ProjectRow | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("project_insights")
    .select("chat_id, chat_last_updated_at, analysis_version, project_json")
    .eq("chat_id", chatId)
    .maybeSingle();

  if (error) {
    console.error("[ProjectStore] Failed to load project insight", error);
    return null;
  }

  return (data as ProjectRow | null) ?? null;
}
