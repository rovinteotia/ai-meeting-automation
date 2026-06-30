"use client"

import type { OneDriveDriveItem as OneDriveItem } from "@/features/onedrive/types"
import type { SupportedOneDriveFolder } from "@/features/onedrive/lib/folders"
import { APP_CONFIG } from "@/shared/config/constants"
import { FolderCard } from "./FolderCard"
import {
  formatRelativeTime,
  getLatestFileDate,
  getItemCount,
  type FolderMeta,
} from "./onedrive-folder-utils"

interface OneDriveFolderCardsGridProps {
  folderMetadata: {
    summaries: FolderMeta | null
    transcripts: FolderMeta | null
    tasks: FolderMeta | null
  }
  summaryFiles: OneDriveItem[]
  transcriptFiles: OneDriveItem[]
  taskFiles: OneDriveItem[]
  onFolderClick: (folder: SupportedOneDriveFolder) => void
  onRename: (id: string, name: string) => void
  onDelete: (id: string) => void
}

export function OneDriveFolderCardsGrid({
  folderMetadata,
  summaryFiles,
  transcriptFiles,
  taskFiles,
  onFolderClick,
  onRename,
  onDelete,
}: OneDriveFolderCardsGridProps) {
  return (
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
          onClick={() => onFolderClick(APP_CONFIG.ONEDRIVE_FOLDER)}
          onRename={(id, name) => onRename(id, name)}
          onDelete={(id) => onDelete(id)}
        />
        <FolderCard
          id={folderMetadata.transcripts?.id}
          name={folderMetadata.transcripts?.name || APP_CONFIG.TRANSCRIPTS_FOLDER}
          itemCount={getItemCount(transcriptFiles, folderMetadata.transcripts)}
          updatedAt={formatRelativeTime(
            getLatestFileDate(transcriptFiles) || folderMetadata.transcripts?.lastModifiedDateTime
          )}
          onClick={() => onFolderClick(APP_CONFIG.TRANSCRIPTS_FOLDER)}
          onRename={(id, name) => onRename(id, name)}
          onDelete={(id) => onDelete(id)}
        />
        <FolderCard
          id={folderMetadata.tasks?.id}
          name={folderMetadata.tasks?.name || APP_CONFIG.TASKS_FOLDER}
          itemCount={getItemCount(taskFiles, folderMetadata.tasks)}
          updatedAt={formatRelativeTime(
            getLatestFileDate(taskFiles) || folderMetadata.tasks?.lastModifiedDateTime
          )}
          onClick={() => onFolderClick(APP_CONFIG.TASKS_FOLDER)}
          onRename={(id, name) => onRename(id, name)}
          onDelete={(id) => onDelete(id)}
        />
      </div>
    </section>
  )
}
