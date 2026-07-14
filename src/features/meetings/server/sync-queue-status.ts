import "server-only";

import connectToDatabase from "@/lib/mongodb/mongoose";
import SyncJobModel from "@/server/models/SyncJob";
import { getISTDate } from "@/lib/timezone";
import type { SyncStatusSummary } from "@/features/meetings/types";

export async function getSyncStatus(userEmail: string): Promise<SyncStatusSummary> {
  await connectToDatabase();
  const jobs = await SyncJobModel.find({ user_email: userEmail }).select("status").lean();

  const pending = jobs.filter((j) => j.status === "pending").length;
  const processing = jobs.filter((j) => j.status === "processing").length;
  const completed = jobs.filter((j) => j.status === "completed").length;
  const failed = jobs.filter((j) => j.status === "failed").length;

  return { pending, processing, completed, failed, total: jobs.length };
}

export async function getPendingJobCount(): Promise<number> {
  await connectToDatabase();
  return SyncJobModel.countDocuments({ status: { $in: ["pending", "processing"] } });
}

export async function getRecentFailedJobs(
  userEmail: string,
  limit: number = 5
): Promise<Array<{ pageTitle: string; errorMessage: string }>> {
  await connectToDatabase();
  const jobs = await SyncJobModel.find({ user_email: userEmail, status: "failed" })
    .select("page_title error_message")
    .sort({ updated_at: -1 })
    .limit(limit)
    .lean();

  return jobs.map((row) => ({
    pageTitle: row.page_title,
    errorMessage: row.error_message ?? "Unknown error",
  }));
}

/**
 * Returns the count of jobs stuck in 'processing' longer than the threshold.
 * These are orphaned jobs from a broken self-chain that never completed.
 */
export async function countStaleSyncJobs(staleThresholdMinutes: number = 30): Promise<number> {
  await connectToDatabase();
  const cutoff = new Date(Date.now() - staleThresholdMinutes * 60 * 1000);
  return SyncJobModel.countDocuments({ status: "processing", started_at: { $lt: cutoff } });
}

/**
 * Resets stale 'processing' jobs back to 'pending' so they can be re-claimed.
 * Returns the number of jobs reset.
 */
export async function resetStaleSyncJobs(staleThresholdMinutes: number = 30): Promise<number> {
  await connectToDatabase();
  const cutoff = new Date(Date.now() - staleThresholdMinutes * 60 * 1000);
  const result = await SyncJobModel.updateMany(
    { status: "processing", started_at: { $lt: cutoff } },
    { $set: { status: "pending", started_at: null, updated_at: getISTDate() } }
  );
  return result.modifiedCount ?? 0;
}
