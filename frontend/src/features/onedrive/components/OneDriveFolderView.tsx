"use client"

import * as React from "react"
import { 
  Folder, 
  FileText, 
  MoreVertical, 
  Download, 
  Search,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Edit3,
} from "lucide-react"
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { FileContentSheet } from "./FileContentSheet"
import { 
  syncAllToOneDriveAction, 
  renameOneDriveItemAction, 
  deleteOneDriveItemAction 
} from "@/features/onedrive/server/onedrive.action"
import { useSearchParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import type { OneDriveDriveItem as OneDriveItem } from "@/features/onedrive/types/onedrive.types"



interface FolderMeta {
  id: string;
  name: string;
  lastModifiedDateTime: string;
  folder?: {
    childCount?: number;
  };
}

interface OneDriveFolderViewProps {
  summaryFiles: OneDriveItem[];
  transcriptFiles: OneDriveItem[];
  taskFiles: OneDriveItem[];
  folderMetadata: {
    summaries: FolderMeta | null;
    transcripts: FolderMeta | null;
    tasks: FolderMeta | null;
  };
}

export function OneDriveFolderView({ 
  summaryFiles, 
  transcriptFiles, 
  taskFiles,
  folderMetadata 
}: OneDriveFolderViewProps) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const selectedFolder = searchParams.get("folder")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [isSyncing, setIsSyncing] = React.useState(false)
  
  // Dialog States
  const [renameItem, setRenameItem] = React.useState<{ id: string, name: string } | null>(null)
  const [deleteItemId, setDeleteItemId] = React.useState<string | null>(null)
  const [newName, setNewName] = React.useState("")
  const [isProcessing, setIsProcessing] = React.useState(false)

  const setSelectedFolder = (folder: string | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (folder) {
      params.set("folder", folder)
    } else {
      params.delete("folder")
    }
    router.push(`?${params.toString()}`)
  }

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
          
          toast.success(
            `Sync complete: ${parts.join(" & ") || "No changes needed"}`,
            { icon: <CheckCircle2 className="h-4 w-4" /> }
          )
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

  const filteredFiles = (
    selectedFolder === "Transcripts" ? transcriptFiles : 
    selectedFolder === "Tasks" ? taskFiles : 
    summaryFiles
  ).filter(file =>
    file.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const mdFiles = filteredFiles.filter(file => file.name.endsWith(".md"))
  const getItemCount = (files: OneDriveItem[], meta: FolderMeta | null) =>
    files.length > 0 ? files.filter(f => (f.name as string)?.endsWith(".md")).length : meta?.folder?.childCount ?? 0;

  // Meeting Summaries folder view
  if (selectedFolder === "Meeting Summaries") {
    return (
      <div className="flex flex-col gap-8 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex flex-col gap-4">
          <div
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors cursor-pointer w-fit"
            onClick={() => setSelectedFolder(null)}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Drive</span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Meeting Summaries</h1>
              <p className="text-muted-foreground">{mdFiles.length} files stored in OneDrive</p>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search in summaries..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Files Table */}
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
                {mdFiles.length > 0 ? (
                  mdFiles.map((file) => (
                    <FileRow key={file.id} file={file} />
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <FileText className="h-10 w-10 opacity-20" />
                        <p>No meeting summaries found.</p>
                      </div>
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

  // Transcripts folder view â€” shows files from Transcripts folder (fetched on the page level)
  if (selectedFolder === "Transcripts") {
    return (
      <div className="flex flex-col gap-8 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex flex-col gap-4">
          <div
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors cursor-pointer w-fit"
            onClick={() => setSelectedFolder(null)}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Drive</span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Transcripts</h1>
              <p className="text-muted-foreground">Raw meeting transcripts synced from Microsoft Teams</p>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search in transcripts..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Files Table */}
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
                {mdFiles.length > 0 ? (
                  mdFiles.map((file) => (
                    <FileRow key={file.id} file={file} />
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center gap-3 text-muted-foreground">
                        <FileText className="h-10 w-10 opacity-20" />
                        <p className="font-medium">No transcripts found.</p>
                        <div className="text-sm text-center max-w-xs space-y-1">
                          <p>Transcripts are saved automatically when you analyze a meeting.</p>
                          <p className="text-xs opacity-70">For past meetings, click <strong>Sync Transcripts</strong> - but note Teams only keeps transcript data for a limited time.</p>
                        </div>
                      </div>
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

  // Tasks folder view
  if (selectedFolder === "Tasks") {
    return (
      <div className="flex flex-col gap-8 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex flex-col gap-4">
          <div
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors cursor-pointer w-fit"
            onClick={() => setSelectedFolder(null)}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Drive</span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Tasks Archive</h1>
              <p className="text-muted-foreground">Individual action items archived for long-term tracking</p>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search in tasks..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Files Table */}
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
                {mdFiles.length > 0 ? (
                  mdFiles.map((file) => (
                    <FileRow key={file.id} file={file} />
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <FileText className="h-10 w-10 opacity-20" />
                        <p>No archived tasks found.</p>
                      </div>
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

  // Root folder grid view
  return (
    <div className="flex flex-col gap-8 pb-10 animate-in fade-in duration-500">
      {/* Page Header */}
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

      {/* Folders Section */}
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold tracking-tight">Folders</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FolderCard
            id={folderMetadata.summaries?.id}
            name={folderMetadata.summaries?.name || "Meeting Summaries"}
            itemCount={getItemCount(summaryFiles, folderMetadata.summaries)}
            updatedAt={formatRelativeTime(
              getLatestFileDate(summaryFiles) || folderMetadata.summaries?.lastModifiedDateTime
            )}
            onClick={() => setSelectedFolder("Meeting Summaries")}
            onRename={(id, name) => {
              setRenameItem({ id, name })
              setNewName(name)
            }}
            onDelete={(id) => setDeleteItemId(id)}
          />
          <FolderCard
            id={folderMetadata.transcripts?.id}
            name={folderMetadata.transcripts?.name || "Transcripts"}
            itemCount={getItemCount(transcriptFiles, folderMetadata.transcripts)}
            updatedAt={formatRelativeTime(
              getLatestFileDate(transcriptFiles) || folderMetadata.transcripts?.lastModifiedDateTime
            )}
            onClick={() => setSelectedFolder("Transcripts")}
            onRename={(id, name) => {
              setRenameItem({ id, name })
              setNewName(name)
            }}
            onDelete={(id) => setDeleteItemId(id)}
          />
          <FolderCard
            id={folderMetadata.tasks?.id}
            name={folderMetadata.tasks?.name || "Tasks"}
            itemCount={getItemCount(taskFiles, folderMetadata.tasks)}
            updatedAt={formatRelativeTime(
              getLatestFileDate(taskFiles) || folderMetadata.tasks?.lastModifiedDateTime
            )}
            onClick={() => setSelectedFolder("Tasks")}
            onRename={(id, name) => {
              setRenameItem({ id, name })
              setNewName(name)
            }}
            onDelete={(id) => setDeleteItemId(id)}
          />
        </div>
      </section>

      {/* Rename Dialog */}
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
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New folder name"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameItem(null)}>Cancel</Button>
            <Button onClick={handleRename} disabled={isProcessing || !newName.trim() || newName === renameItem?.name}>
              {isProcessing ? "Renaming..." : "Rename"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={!!deleteItemId} onOpenChange={(open) => !open && setDeleteItemId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Folder</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this folder? This action will remove the folder and all its contents from OneDrive and cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteItemId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isProcessing}>
              {isProcessing ? "Deleting..." : "Delete Permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Sub-component for individual file rows to improve scalability and maintainability. */
function FileRow({ file }: { file: OneDriveItem }) {
  const downloadUrl = file["@microsoft.graph.downloadUrl"] || file.webUrl;

  const NameTrigger = (
    <span className="font-medium truncate max-w-[200px] sm:max-w-[400px] hover:text-primary hover:underline transition-all cursor-pointer">
      {file.name}
    </span>
  );

  return (
    <tr className="group hover:bg-muted/30 transition-colors">
      <td className="px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText className="h-5 w-5" />
          </div>
          <FileContentSheet
            itemId={file.id}
            fileName={file.name}
            trigger={NameTrigger}
          />
        </div>
      </td>
      <td className="px-6 py-4 text-sm text-muted-foreground whitespace-nowrap">
        {new Date(file.lastModifiedDateTime).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric'
        })}
      </td>
      <td className="px-6 py-4 text-sm text-muted-foreground whitespace-nowrap">
        {(file.size / 1024).toFixed(1)} KB
      </td>
      <td className="px-6 py-4 text-right">
        <div className="flex items-center justify-end">
          <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity" asChild title="Download">
            <a href={downloadUrl} download={file.name}>
              <Download className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </td>
    </tr>
  );
}

function formatRelativeTime(dateString?: string): string {
  if (!dateString) return "Not synced";
  
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  
  if (diffInSeconds < 60) return "Just now";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`;
  
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getLatestFileDate(files: OneDriveItem[]): string | undefined {
  if (!files || files.length === 0) return undefined;
  
  const dates = files
    .map(f => f.lastModifiedDateTime)
    .filter(Boolean)
    .map(d => new Date(d).getTime());
    
  if (dates.length === 0) return undefined;
  
  return new Date(Math.max(...dates)).toISOString();
}

function FolderCard({ 
  id,
  name, 
  itemCount, 
  updatedAt, 
  onClick,
  onRename,
  onDelete
}: { 
  id?: string,
  name: string, 
  itemCount: number, 
  updatedAt: string, 
  onClick?: () => void,
  onRename?: (id: string, currentName: string) => void,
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
                onClick={(e) => e.stopPropagation()}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem 
                className="gap-2 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  if (id) onRename?.(id, name);
                }}
              >
                <Edit3 className="h-4 w-4" />
                <span>Rename</span>
              </DropdownMenuItem>
              <DropdownMenuItem 
                className="gap-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
                onClick={(e) => {
                  e.stopPropagation();
                  if (id) onDelete?.(id);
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
          <p className="text-xs text-muted-foreground">{itemCount} items · {updatedAt}</p>
        </div>

        <div className="flex items-center gap-1 text-xs font-semibold text-primary opacity-0 group-hover:opacity-100 transition-all translate-x-[-10px] group-hover:translate-x-0">
          <span>View Folder</span>
          <ArrowRight className="h-3 w-3" />
        </div>
      </div>
    </Card>
  )
}

