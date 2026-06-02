"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Folder,
  MoreVertical,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  deleteOneDriveItemAction,
  renameOneDriveItemAction,
  syncAllToOneDriveAction,
} from "@/features/onedrive/actions/onedrive.action"
import { FileContentSheet } from "@/features/onedrive/components/FileContentSheet"
import {
  ONEDRIVE_FOLDER_COPY,
  buildOneDriveFolderHref,
  getOneDriveFilesForFolder,
  type SupportedOneDriveFolder,
} from "@/features/onedrive/lib/folders"
import type { OneDriveDriveItem as OneDriveItem, OneDriveSyncRun } from "@/features/onedrive/types"
import { APP_CONFIG } from "@/shared/config/constants"

interface FolderMeta {
  id: string
  name: string
  lastModifiedDateTime: string
  folder?: {
    childCount?: number
  }
}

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

  const getItemCount = (files: OneDriveItem[], meta: FolderMeta | null) =>
    files.length > 0
      ? files.filter((file) => file.name.endsWith(".md")).length
      : meta?.folder?.childCount ?? 0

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
            onRename={(id, name) => {
              setRenameItem({ id, name })
              setNewName(name)
            }}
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
            onRename={(id, name) => {
              setRenameItem({ id, name })
              setNewName(name)
            }}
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
            onRename={(id, name) => {
              setRenameItem({ id, name })
              setNewName(name)
            }}
            onDelete={(id) => setDeleteItemId(id)}
          />
        </div>
      </section>

      <Dialog open={!!renameItem} onOpenChange={(open) => !open && setRenameItem(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Rename Folder</DialogTitle>
            <DialogDescription>
              Enter a new name for the folder. This will also update the folder name in OneDrive.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="New folder name"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameItem(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleRename}
              disabled={isProcessing || !newName.trim() || newName === renameItem?.name}
            >
              {isProcessing ? "Renaming..." : "Rename"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteItemId} onOpenChange={(open) => !open && setDeleteItemId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Folder</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this folder? This action will remove the folder and all its contents from OneDrive and cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteItemId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isProcessing}>
              {isProcessing ? "Deleting..." : "Delete Permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SyncRunSummary({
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

function SelectedOneDriveFolderView({
  folder,
  files,
  searchQuery,
  onBack,
  onSearchQueryChange,
}: {
  folder: SupportedOneDriveFolder
  files: OneDriveItem[]
  searchQuery: string
  onBack: () => void
  onSearchQueryChange: (value: string) => void
}) {
  const copy = ONEDRIVE_FOLDER_COPY[folder]
  const description =
    folder === APP_CONFIG.ONEDRIVE_FOLDER
      ? `${files.length} files stored in OneDrive`
      : copy.description

  return (
    <div className="flex flex-col gap-8 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-4">
        <button
          className="flex w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary"
          onClick={onBack}
          type="button"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Drive</span>
        </button>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{copy.title}</h1>
            <p className="text-muted-foreground">{description}</p>
          </div>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={copy.searchPlaceholder}
          className="pl-9"
          value={searchQuery}
          onChange={(event) => onSearchQueryChange(event.target.value)}
        />
      </div>

      <Card className="overflow-hidden border-none shadow-sm ring-1 ring-border/50">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b bg-muted/30 text-xs font-medium uppercase text-muted-foreground">
              <tr>
                <th className="px-6 py-4">Name</th>
                <th className="px-6 py-4">Modified</th>
                <th className="px-6 py-4">Size</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {files.length > 0 ? (
                files.map((file) => <FileRow key={file.id} file={file} />)
              ) : (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center">
                    <EmptyFolderMessage folder={folder} />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

function EmptyFolderMessage({ folder }: { folder: SupportedOneDriveFolder }) {
  const copy = ONEDRIVE_FOLDER_COPY[folder]
  const transcriptCopy = ONEDRIVE_FOLDER_COPY[APP_CONFIG.TRANSCRIPTS_FOLDER]

  return (
    <div className="flex flex-col items-center gap-3 text-muted-foreground">
      <FileText className="h-10 w-10 opacity-20" />
      <p className={folder === APP_CONFIG.TRANSCRIPTS_FOLDER ? "font-medium" : undefined}>
        {copy.emptyTitle}
      </p>
      {folder === APP_CONFIG.TRANSCRIPTS_FOLDER ? (
        <div className="max-w-xs space-y-1 text-center text-sm">
          <p>{transcriptCopy.emptyDescription}</p>
          <p className="text-xs opacity-70">
            For past meetings, click <strong>Sync Transcripts</strong> - but note Teams only keeps transcript data for a limited time.
          </p>
        </div>
      ) : null}
    </div>
  )
}

function FileRow({ file }: { file: OneDriveItem }) {
  const downloadUrl = file["@microsoft.graph.downloadUrl"] || file.webUrl

  const nameTrigger = (
    <span className="max-w-[200px] truncate font-medium transition-all hover:text-primary hover:underline sm:max-w-[400px]">
      {file.name}
    </span>
  )

  return (
    <tr className="group transition-colors hover:bg-muted/30">
      <td className="px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText className="h-5 w-5" />
          </div>
          <FileContentSheet itemId={file.id} fileName={file.name} trigger={nameTrigger} />
        </div>
      </td>
      <td className="whitespace-nowrap px-6 py-4 text-sm text-muted-foreground">
        {new Date(file.lastModifiedDateTime).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}
      </td>
      <td className="whitespace-nowrap px-6 py-4 text-sm text-muted-foreground">
        {(file.size / 1024).toFixed(1)} KB
      </td>
      <td className="px-6 py-4 text-right">
        <div className="flex items-center justify-end">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 opacity-0 transition-opacity group-hover:opacity-100"
            asChild
            title="Download"
          >
            <a href={downloadUrl} download={file.name}>
              <Download className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </td>
    </tr>
  )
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

function getLatestFileDate(files: OneDriveItem[]): string | undefined {
  if (files.length === 0) return undefined

  const dates = files
    .map((file) => file.lastModifiedDateTime)
    .filter(Boolean)
    .map((date) => new Date(date).getTime())

  if (dates.length === 0) return undefined

  return new Date(Math.max(...dates)).toISOString()
}

function FolderCard({
  id,
  name,
  itemCount,
  updatedAt,
  onClick,
  onRename,
  onDelete,
}: {
  id?: string
  name: string
  itemCount: number
  updatedAt: string
  onClick?: () => void
  onRename?: (id: string, currentName: string) => void
  onDelete?: (id: string) => void
}) {
  return (
    <Card
      className="group cursor-pointer border-none p-5 shadow-sm ring-1 ring-border/50 transition-all hover:ring-primary/30 hover:shadow-md"
      onClick={onClick}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary shadow-sm transition-transform group-hover:scale-110">
            <Folder className="h-6 w-6 fill-primary/20" />
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:bg-muted"
                onClick={(event) => event.stopPropagation()}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                className="cursor-pointer gap-2"
                onClick={(event) => {
                  event.stopPropagation()
                  if (id) onRename?.(id, name)
                }}
              >
                <Edit3 className="h-4 w-4" />
                <span>Rename</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive"
                onClick={(event) => {
                  event.stopPropagation()
                  if (id) onDelete?.(id)
                }}
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex flex-col gap-1">
          <h3 className="font-bold tracking-tight">{name}</h3>
          <p className="text-xs text-muted-foreground">
            {itemCount} items - {updatedAt}
          </p>
        </div>

        <div className="flex translate-x-[-10px] items-center gap-1 text-xs font-semibold text-primary opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100">
          <span>View Folder</span>
          <ArrowRight className="h-3 w-3" />
        </div>
      </div>
    </Card>
  )
}
