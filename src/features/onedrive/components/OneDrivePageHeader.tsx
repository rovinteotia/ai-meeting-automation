"use client"

import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"

interface OneDrivePageHeaderProps {
  isSyncing: boolean
  onSync: () => void
}

export function OneDrivePageHeader({ isSyncing, onSync }: OneDrivePageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">OneDrive</h1>
        <p className="text-muted-foreground">Manage your meeting summaries and transcripts.</p>
      </div>
      <Button
        className="gap-2 self-start sm:self-auto shadow-sm"
        onClick={onSync}
        disabled={isSyncing}
      >
        <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
        <span>{isSyncing ? "Syncing..." : "Sync All Data"}</span>
      </Button>
    </div>
  )
}
