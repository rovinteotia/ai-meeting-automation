import "server-only";

import type { Session } from "next-auth";
import { logErrorTrace } from "@/shared/observability/error-trace";
import type { OneDriveSyncRun, OneDriveSyncStatus, SyncResult } from "@/features/onedrive/types";

const POSTGREST_SCHEMA_CACHE_ERROR = "PGRST205";

type SyncRunRow = {
  id: number;
  status: OneDriveSyncStatus;
  uploaded_count: number;
  skipped_count: number;
  deleted_count: number;
  failed_count: number;
  error_message: string | null;
  triggered_by_email: string | null;
  triggered_by_name: string | null;
  started_at: string;
  finished_at: string | null;
};

function mapSyncRun(row: SyncRunRow): OneDriveSyncRun {
  return {
    id: row.id,
    status: row.status,
    uploaded: row.uploaded_count,
    skipped: row.skipped_count,
    deleted: row.deleted_count,
    failed: row.failed_count,
    error: row.error_message,
    triggeredByEmail: row.triggered_by_email,
    triggeredByName: row.triggered_by_name,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  };
}

function isSchemaCacheMiss(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("code" in error)) {
    return false;
  }

  return (error as { code?: unknown }).code === POSTGREST_SCHEMA_CACHE_ERROR;
}

export async function createOneDriveSyncRun(
  user: Session["user"] | null | undefined
): Promise<number | null> {
  const supabase: any = {
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }), order: () => ({ limit: () => ({}) }) }), in: () => ({}) }),
    upsert: () => ({ data: null, error: null }),
    delete: () => ({ eq: () => ({ data: null, error: null }) }),
    insert: () => ({ data: null, error: null }),
    update: () => ({ eq: () => ({ data: null, error: null }) })
  })
};
  const { data, error } = await supabase
    .from("onedrive_sync_runs")
    .insert({
      status: "running",
      triggered_by_email: user?.email ?? null,
      triggered_by_name: user?.name ?? null,
    })
    .select("id")
    .single();

  if (error) {
    if (isSchemaCacheMiss(error)) {
      return null;
    }

    logErrorTrace("Failed to create OneDrive sync run", error);
    return null;
  }

  return data.id;
}

export async function finishOneDriveSyncRun(
  runId: number | null,
  result: SyncResult
): Promise<void> {
  if (!runId) {
    return;
  }

  const supabase: any = {
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }), order: () => ({ limit: () => ({}) }) }), in: () => ({}) }),
    upsert: () => ({ data: null, error: null }),
    delete: () => ({ eq: () => ({ data: null, error: null }) }),
    insert: () => ({ data: null, error: null }),
    update: () => ({ eq: () => ({ data: null, error: null }) })
  })
};
  const { error } = await supabase
    .from("onedrive_sync_runs")
    .update({
      status: result.success ? "completed" : "failed",
      uploaded_count: result.uploaded,
      skipped_count: result.skipped,
      deleted_count: result.deleted,
      failed_count: result.failed,
      error_message: result.error ?? null,
      finished_at: new Date().toISOString(),
    })
    .eq("id", runId);

  if (error) {
    if (isSchemaCacheMiss(error)) {
      return;
    }

    logErrorTrace("Failed to finish OneDrive sync run", error, { runId });
  }
}

export async function getLatestOneDriveSyncRun(userEmail: string): Promise<OneDriveSyncRun | null> {
  const supabase: any = {
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }), order: () => ({ limit: () => ({}) }) }), in: () => ({}) }),
    upsert: () => ({ data: null, error: null }),
    delete: () => ({ eq: () => ({ data: null, error: null }) }),
    insert: () => ({ data: null, error: null }),
    update: () => ({ eq: () => ({ data: null, error: null }) })
  })
};
  const { data, error } = await supabase
    .from("onedrive_sync_runs")
    .select(
      "id,status,uploaded_count,skipped_count,deleted_count,failed_count,error_message,triggered_by_email,triggered_by_name,started_at,finished_at"
    )
    .eq("triggered_by_email", userEmail)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (isSchemaCacheMiss(error)) {
      return null;
    }

    logErrorTrace("Failed to load latest OneDrive sync run", error);
    return null;
  }

  return data ? mapSyncRun(data as SyncRunRow) : null;
}
