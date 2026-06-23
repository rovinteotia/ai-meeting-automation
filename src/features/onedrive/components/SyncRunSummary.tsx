import * as React from "react"
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react"
import type { OneDriveSyncRun } from "@/features/onedrive/types"

export function SyncRunSummary({
  latestSyncRun,
  isSyncing,
}: {
  latestSyncRun: OneDriveSyncRun | null
  isSyncing: boolean
}) {
  const status = isSyncing ? "running" : latestSyncRun?.status
  const statusCopy = getSyncStatusCopy(status)
  const finishedAt = latestSyncRun?.finishedAt ?? latestSyncRun?.startedAt

  return (
    <div className="rounded-lg border border-border bg-background p-5 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className={statusCopy.iconClass}>{statusCopy.icon}</div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">Sync status</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {latestSyncRun
                ? `${statusCopy.label} ${finishedAt ? `- ${formatRelativeTime(finishedAt)}` : ""}`
                : "No sync run recorded yet"}
            </p>
            {latestSyncRun?.triggeredByName || latestSyncRun?.triggeredByEmail ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Triggered by {latestSyncRun.triggeredByName ?? latestSyncRun.triggeredByEmail}
              </p>
            ) : null}
            {latestSyncRun?.error ? (
              <p className="mt-2 max-w-2xl text-sm text-red-600">{latestSyncRun.error}</p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 text-center sm:min-w-[420px]">
          <SyncMetric label="Uploaded" value={latestSyncRun?.uploaded ?? 0} />
          <SyncMetric label="Skipped" value={latestSyncRun?.skipped ?? 0} />
          <SyncMetric label="Deleted" value={latestSyncRun?.deleted ?? 0} />
          <SyncMetric label="Failed" value={latestSyncRun?.failed ?? 0} />
        </div>
      </div>
    </div>
  )
}

function SyncMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-border bg-muted/20 px-3 py-2">
      <div className="text-lg font-semibold text-foreground">{value}</div>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
    </div>
  )
}

function getSyncStatusCopy(status: OneDriveSyncRun["status"] | undefined) {
  if (status === "running") {
    return {
      label: "Sync in progress",
      icon: <RefreshCw className="h-5 w-5 animate-spin" />,
      iconClass: "rounded-lg bg-blue-50 p-2 text-blue-600",
    }
  }

  if (status === "failed") {
    return {
      label: "Last sync failed",
      icon: <AlertCircle className="h-5 w-5" />,
      iconClass: "rounded-lg bg-red-50 p-2 text-red-600",
    }
  }

  if (status === "completed") {
    return {
      label: "Last sync completed",
      icon: <CheckCircle2 className="h-5 w-5" />,
      iconClass: "rounded-lg bg-emerald-50 p-2 text-emerald-600",
    }
  }

  return {
    label: "Not synced yet",
    icon: <RefreshCw className="h-5 w-5" />,
    iconClass: "rounded-lg bg-muted p-2 text-muted-foreground",
  }
}

function formatRelativeTime(dateString?: string): string {
  if (!dateString) return "Not synced"

  const date = new Date(dateString)
  const now = new Date()
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)

  if (diffInSeconds < 60) return "Just now"
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`
  if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`

  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}
