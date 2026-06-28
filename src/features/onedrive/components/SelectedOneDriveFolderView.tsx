import * as React from "react"
import { Download, FileText, Search } from "lucide-react"

import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { useBreadcrumbStore } from "@/shared/store/breadcrumb-store"
import { FileContentSheet } from "@/features/onedrive/components/FileContentSheet"
import { ONEDRIVE_FOLDER_COPY, type SupportedOneDriveFolder } from "@/features/onedrive/lib/folders"
import type { OneDriveDriveItem as OneDriveItem } from "@/features/onedrive/types"
import { APP_CONFIG } from "@/shared/config/constants"

interface SelectedOneDriveFolderViewProps {
  folder: SupportedOneDriveFolder
  files: OneDriveItem[]
  searchQuery: string
  onSearchQueryChange: (value: string) => void
}

export function SelectedOneDriveFolderView({
  folder,
  files,
  searchQuery,
  onSearchQueryChange,
}: SelectedOneDriveFolderViewProps) {
  const copy = ONEDRIVE_FOLDER_COPY[folder]
  const description =
    folder === APP_CONFIG.ONEDRIVE_FOLDER
      ? `${files.length} files stored in OneDrive`
      : copy.description

  const setOverride = useBreadcrumbStore((state) => state.setOverride)
  const removeOverride = useBreadcrumbStore((state) => state.removeOverride)

  React.useEffect(() => {
    setOverride("/onedrive/folder", copy.title)
    return () => removeOverride("/onedrive/folder")
  }, [copy.title, setOverride, removeOverride])

  return (
    <div className="flex flex-col gap-8 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-4">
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
