import "server-only";

import { OneNotePermissionError } from "@/features/onenote/server/onenote-errors";
import type {
  OneNoteNotebook,
  OneNoteNotebookSummary,
  OneNotePage,
  OneNotePageSummary,
  OneNoteSection,
  OneNoteSectionSummary,
} from "@/features/onenote/types";

export function throwIfOneNoteForbidden(res: Response): void {
  if (res.status === 403) {
    throw new OneNotePermissionError(
      "OneNote access was denied. Please sign out and sign back in so the new Notes.ReadWrite scope is included in your session."
    );
  }
}

export function mapOneNoteNotebook(notebook: OneNoteNotebook): OneNoteNotebookSummary {
  return {
    id: notebook.id,
    displayName: notebook.displayName,
    webUrl: notebook.links?.oneNoteWebUrl?.href ?? null,
    clientUrl: notebook.links?.oneNoteClientUrl?.href ?? null,
    createdDateTime: notebook.createdDateTime ?? null,
    lastModifiedDateTime: notebook.lastModifiedDateTime ?? null,
    isDefault: notebook.isDefault ?? false,
    isShared: notebook.isShared ?? false,
    sectionCount: notebook.sections?.length ?? null,
  };
}

export function mapOneNoteSection(section: OneNoteSection): OneNoteSectionSummary {
  return {
    id: section.id,
    displayName: section.displayName?.trim() || "Untitled section",
    webUrl: section.links?.oneNoteWebUrl?.href ?? null,
    clientUrl: section.links?.oneNoteClientUrl?.href ?? null,
    createdDateTime: section.createdDateTime ?? null,
    lastModifiedDateTime: section.lastModifiedDateTime ?? null,
  };
}

export function mapOneNotePage(page: OneNotePage): OneNotePageSummary {
  return {
    id: page.id,
    title: page.title?.trim() || "Untitled page",
    webUrl: page.links?.oneNoteWebUrl?.href ?? null,
    clientUrl: page.links?.oneNoteClientUrl?.href ?? null,
    createdDateTime: page.createdDateTime ?? null,
    lastModifiedDateTime: page.lastModifiedDateTime ?? null,
  };
}

export function getOneNoteCacheKey(
  scope: "notebooks" | "notebook" | "sections" | "pages" | "page-content",
  accessToken: string,
  entityId?: string
): string {
  return [scope, accessToken, entityId ?? "all"].join(":");
}
