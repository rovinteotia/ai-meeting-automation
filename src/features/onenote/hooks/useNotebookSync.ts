"use client";

import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import { triggerPendingWeeklySyncAction } from "@/features/meetings/actions/sync.action";

export type SyncProgress = {
  isRunning: boolean;
  isComplete: boolean;
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  total: number;
};

const POLL_INTERVAL_MS = 3_000;

export function useNotebookSync() {
  const [syncProgress, setSyncProgress] = useState<SyncProgress | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function stopPolling() {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }

  function startPolling() {
    if (pollingRef.current) return;
    pollingRef.current = setInterval(async () => {
      try {
        const res = await fetch("/api/sync/status");
        if (!res.ok) {
          stopPolling();
          return;
        }
        const status: SyncProgress = await res.json();
        setSyncProgress(status);

        if (status.isComplete || (!status.isRunning && status.total > 0)) {
          // If the server-side chain was cut off, we should have pending jobs left
          if (status.pending > 0) {
            toast.loading(`Resuming sync... (${status.pending} pending)`);
            await fetch("/api/sync/kickstart", { method: "POST" });
            return; // keep polling
          }

          stopPolling();
          setIsSyncing(false);
          toast.success(
            `Sync complete: ${status.completed} succeeded, ${status.failed} failed`,
            { duration: 5000 }
          );
          window.location.reload();
        }
      } catch {
        stopPolling();
        setIsSyncing(false);
      }
    }, POLL_INTERVAL_MS);
  }

  useEffect(() => {
    return () => stopPolling();
  }, []);

  const handleSync = async () => {
    setIsSyncing(true);
    setSyncProgress(null);

    toast.loading("Planning sync segments...");

    try {
      const result = await triggerPendingWeeklySyncAction();
      toast.dismiss();

      if (!result.success || "error" in result) {
        const errorMsg = "error" in result ? result.error : "Unknown error";
        toast.error(`Sync failed: ${errorMsg}`);
        setIsSyncing(false);
        return;
      }

      if (result.queueCount === 0) {
        toast.info(result.message || "No new pending segments to sync, checking for stuck jobs...");
      } else {
        toast.success(`Planned ${result.queueCount} segment(s). Starting...`);
      }

      const kickRes = await fetch("/api/sync/kickstart", { method: "POST" });
      if (kickRes.ok) {
        startPolling();
      } else {
        setIsSyncing(false);
        toast.error("Failed to start sync processing chain");
      }
    } catch (error) {
      toast.dismiss();
      toast.error(error instanceof Error ? error.message : "Sync failed unexpectedly");
      setIsSyncing(false);
    }
  };

  return {
    syncProgress,
    isSyncing,
    handleSync,
  };
}
