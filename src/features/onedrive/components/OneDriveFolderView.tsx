"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  deleteOneDriveItemAction,
  renameOneDriveItemAction,
  syncAllToOneDriveAction,
} from "@/features/onedrive/actions/onedrive.action"
import {
  buildOneDriveFolderHref,
  getOneDriveFilesForFolder,
  type SupportedOneDriveFolder,
} from "@/features/onedrive/lib/folders"
import type { OneDriveDriveItem as OneDriveItem, OneDriveSyncRun } from "@/features/onedrive/types"
import { APP_CONFIG } from "@/shared/config/constants"
import { SyncRunSummary } from "./SyncRunSummary"
import { FolderCard } from "./FolderCard"
import { SelectedOneDriveFolderView } from "./SelectedOneDriveFolderView"
import { RenameFolderDialog, DeleteFolderDialog } from "./OneDriveFolderDialogs"
import {
  formatRelativeTime,
  getLatestFileDate,
  getItemCount,
  type FolderMeta,
} from "./onedrive-folder-utils"

interface OneDriveFolderViewProps {
  selectedFolder: SupportedOneDriveFolder | null
  summaryFiles: OneDriveItem[]
  transcriptFiles: OneDriveItem[]
  taskFiles: OneDriveItem[]
  folderMetadata: {
    summaries: FolderMeta | null
    transcripts: FolderMeta | null
    tasks: FolderMeta | null
  }
  latestSyncRun: OneDriveSyncRun | null
}

export function OneDriveFolderView({
  selectedFolder,
  summaryFiles,
  transcriptFiles,
  taskFiles,
  folderMetadata,
  latestSyncRun,
}: OneDriveFolderViewProps) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = React.useState("")
  const [isSyncing, setIsSyncing] = React.useState(false)
  const [renameItem, setRenameItem] = React.useState<{ id: string; name: string } | null>(null)
  const [deleteItemId, setDeleteItemId] = React.useState<string | null>(null)
  const [newName, setNewName] = React.useState("")
  const [isProcessing, setIsProcessing] = React.useState(false)

  const setSelectedFolder = (folder: SupportedOneDriveFolder | null) => {
    router.push(buildOneDriveFolderHref(folder ?? undefined))
  }

  const filesByFolder = React.useMemo(
    () => ({
      [APP_CONFIG.ONEDRIVE_FOLDER]: summaryFiles,
      [APP_CONFIG.TRANSCRIPTS_FOLDER]: transcriptFiles,
      [APP_CONFIG.TASKS_FOLDER]: taskFiles,
    }),
    [summaryFiles, taskFiles, transcriptFiles]
  )

  const selectedFolderFiles = selectedFolder
    ? getOneDriveFilesForFolder(selectedFolder, filesByFolder)
    : summaryFiles

  const mdFiles = selectedFolderFiles
    .filter((file) => file.name.toLowerCase().includes(searchQuery.toLowerCase()))
    .filter((file) => file.name.endsWith(".md"))

  const handleSyncTranscripts = async () => {
    setIsSyncing(true)
    try {
      const result = await syncAllToOneDriveAction()
      if (result.success) {
        const { uploaded, skipped, deleted } = result
        if (uploaded === 0 && deleted === 0) {
          toast.info(`Folders are already up to date (${skipped} meetings checked)`, {
            icon: <CheckCircle2 className="h-4 w-4" />,
          })
        } else {
          const parts = []
          if (uploaded > 0) parts.push(`${uploaded} uploaded`)
          if (deleted > 0) parts.push(`${deleted} cleaned up`)
          toast.success(`Sync complete: ${parts.join(" & ") || "No changes needed"}`, {
            icon: <CheckCircle2 className="h-4 w-4" />,
          })
        }
        router.refresh()
      } else {
        toast.error(result.error ?? "Sync failed", {
          icon: <AlertCircle className="h-4 w-4" />,
        })
      }
    } catch {
      toast.error("An unexpected error occurred during sync.")
    } finally {
      setIsSyncing(false)
    }
  }

  const handleRename = async () => {
    if (!renameItem || !newName.trim()) return
    setIsProcessing(true)
    try {
      const result = await renameOneDriveItemAction(renameItem.id, newName.trim())
      if (result.success) {
        toast.success("Folder renamed successfully")
        setRenameItem(null)
        setNewName("")
        router.refresh()
      } else {
        toast.error(result.error ?? "Failed to rename folder")
      }
    } catch {
      toast.error("An unexpected error occurred")
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteItemId) return
    setIsProcessing(true)
    try {
      const result = await deleteOneDriveItemAction(deleteItemId)
      if (result.success) {
        toast.success("Folder deleted successfully")
        setDeleteItemId(null)
        router.refresh()
      } else {
        toast.error(result.error ?? "Failed to delete folder")
      }
    } catch {
      toast.error("An unexpected error occurred")
    } finally {
      setIsProcessing(false)
    }
  }

  if (selectedFolder) {
    return (
      <SelectedOneDriveFolderView
        folder={selectedFolder}
        files={mdFiles}
        searchQuery={searchQuery}
        onBack={() => setSelectedFolder(null)}
        onSearchQueryChange={setSearchQuery}
      />
    )
  }

  return (
    <div className="flex flex-col gap-8 pb-10 animate-in fade-in duration-500">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">OneDrive</h1>
          <p className="text-muted-foreground">Manage your meeting summaries and transcripts.</p>
        </div>
        <Button
          className="gap-2 self-start sm:self-auto shadow-sm"
          onClick={handleSyncTranscripts}
          disabled={isSyncing}
        >
          <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
          <span>{isSyncing ? "Syncing..." : "Sync All Data"}</span>
        </Button>
      </div>

      <section className="flex flex-col gap-4">
        <SyncRunSummary latestSyncRun={latestSyncRun} isSyncing={isSyncing} />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold tracking-tight">Folders</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FolderCard
            id={folderMetadata.summaries?.id}
            name={folderMetadata.summaries?.name || APP_CONFIG.ONEDRIVE_FOLDER}
            itemCount={getItemCount(summaryFiles, folderMetadata.summaries)}
            updatedAt={formatRelativeTime(
              getLatestFileDate(summaryFiles) || folderMetadata.summaries?.lastModifiedDateTime
            )}
            onClick={() => setSelectedFolder(APP_CONFIG.ONEDRIVE_FOLDER)}
            onRename={(id, name) => { setRenameItem({ id, name }); setNewName(name) }}
            onDelete={(id) => setDeleteItemId(id)}
          />
          <FolderCard
            id={folderMetadata.transcripts?.id}
            name={folderMetadata.transcripts?.name || APP_CONFIG.TRANSCRIPTS_FOLDER}
            itemCount={getItemCount(transcriptFiles, folderMetadata.transcripts)}
            updatedAt={formatRelativeTime(
              getLatestFileDate(transcriptFiles) || folderMetadata.transcripts?.lastModifiedDateTime
            )}
            onClick={() => setSelectedFolder(APP_CONFIG.TRANSCRIPTS_FOLDER)}
            onRename={(id, name) => { setRenameItem({ id, name }); setNewName(name) }}
            onDelete={(id) => setDeleteItemId(id)}
          />
          <FolderCard
            id={folderMetadata.tasks?.id}
            name={folderMetadata.tasks?.name || APP_CONFIG.TASKS_FOLDER}
            itemCount={getItemCount(taskFiles, folderMetadata.tasks)}
            updatedAt={formatRelativeTime(
              getLatestFileDate(taskFiles) || folderMetadata.tasks?.lastModifiedDateTime
            )}
            onClick={() => setSelectedFolder(APP_CONFIG.TASKS_FOLDER)}
            onRename={(id, name) => { setRenameItem({ id, name }); setNewName(name) }}
            onDelete={(id) => setDeleteItemId(id)}
          />
        </div>
      </section>

      <RenameFolderDialog
        renameItem={renameItem}
        newName={newName}
        isProcessing={isProcessing}
        onNewNameChange={setNewName}
        onClose={() => setRenameItem(null)}
        onConfirm={handleRename}
      />

      <DeleteFolderDialog
        deleteItemId={deleteItemId}
        isProcessing={isProcessing}
        onClose={() => setDeleteItemId(null)}
        onConfirm={handleDelete}
      />
    </div>
  )
}
