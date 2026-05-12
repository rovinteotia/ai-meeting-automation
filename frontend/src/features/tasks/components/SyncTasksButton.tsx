"use client"

import * as React from "react"
import { RefreshCw, CheckCircle2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui"
import { syncTasksToOneDriveAction } from "@/features/onedrive/server/onedrive.action"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

export function SyncTasksButton() {
  const [isSyncing, setIsSyncing] = React.useState(false)
  const router = useRouter()

  const handleSync = async () => {
    setIsSyncing(true)
    try {
      const result = await syncTasksToOneDriveAction()
      if (result.success) {
        const { uploaded, deleted } = result
        if (uploaded === 0 && deleted === 0) {
          toast.info("Tasks are already synced to OneDrive", {
            icon: <CheckCircle2 className="h-4 w-4" />,
          })
        } else {
          const parts = []
          if (uploaded > 0) parts.push(`${uploaded} archived`)
          if (deleted > 0) parts.push(`${deleted} cleaned up`)
          
          toast.success(`Sync complete: ${parts.join(" & ")}`, {
            icon: <CheckCircle2 className="h-4 w-4" />,
          })
          router.refresh()
        }
      } else {
        toast.error(result.error || "Failed to sync tasks", {
          icon: <AlertCircle className="h-4 w-4" />,
        })
      }
    } catch (err) {
      toast.error("An unexpected error occurred during sync.")
    } finally {
      setIsSyncing(false)
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="gap-2 border-primary/20 hover:bg-primary/5 hover:border-primary/40 transition-all shadow-sm"
      onClick={handleSync}
      disabled={isSyncing}
    >
      <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
      <span>{isSyncing ? "Syncing..." : "Sync to OneDrive"}</span>
    </Button>
  )
}
