import "server-only";

import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import type { SyncJobRow, SyncStatusSummary } from "@/features/meetings/types";

export async function getSyncStatus(userEmail: string): Promise<SyncStatusSummary> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("sync_jobs")
    .select("status")
    .eq("user_email", userEmail);

  if (error) {
    throw new Error(`Failed to get sync status: ${error.message}`);
  }

  const jobs = data as Pick<SyncJobRow, "status">[];
  const pending = jobs.filter((j) => j.status === "pending").length;
  const processing = jobs.filter((j) => j.status === "processing").length;
  const completed = jobs.filter((j) => j.status === "completed").length;
  const failed = jobs.filter((j) => j.status === "failed").length;

  return { pending, processing, completed, failed, total: jobs.length };
}

export async function getPendingJobCount(): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { count, error } = await supabase
    .from("sync_jobs")
    .select("id", { count: "exact", head: true })
    .in("status", ["pending", "processing"]);

  if (error) {
    throw new Error(`Failed to count pending jobs: ${error.message}`);
  }

  return count ?? 0;
}

export async function getRecentFailedJobs(
  userEmail: string,
  limit: number = 5
): Promise<Array<{ pageTitle: string; errorMessage: string }>> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("sync_jobs")
    .select("page_title, error_message")
    .eq("user_email", userEmail)
    .eq("status", "failed")
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error) {
    return [];
  }

  return (data ?? []).map(
    (row: { page_title: string; error_message: string | null }) => ({
      pageTitle: row.page_title,
      errorMessage: row.error_message ?? "Unknown error",
    })
  );
}

/**
 * --- Fix 4: Stale-job watchdog ---
 * Returns the count of jobs stuck in 'processing' for longer than the
 * threshold. These are jobs from a broken self-chain that never completed.
 */
export async function countStaleSyncJobs(
  staleThresholdMinutes: number = 30
): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("count_stale_sync_jobs", {
    stale_threshold_minutes: staleThresholdMinutes,
  });

  if (error) {
    return 0;
  }

  return Number(data ?? 0);
}

/**
 * Resets stale 'processing' jobs back to 'pending' so they can be re-claimed.
 * Returns the number of jobs reset.
 */
export async function resetStaleSyncJobs(
  staleThresholdMinutes: number = 30
): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("reset_stale_sync_jobs", {
    stale_threshold_minutes: staleThresholdMinutes,
  });

  if (error) {
    return 0;
  }

  return Number(data ?? 0);
}
