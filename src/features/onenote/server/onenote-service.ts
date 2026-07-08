/**
 * Barrel re-export for all OneNote service functions.
 *
 * Consumers import from "@/features/onenote/server/onenote-service" as before —
 * no import paths need to change. The implementation is split across:
 *   - onenote-mappers.ts         → shared helpers (mappers, cache key, guards)
 *   - onenote-notebook-service.ts → notebook CRUD + drive resolution
 *   - onenote-section-service.ts  → section CRUD
 *   - onenote-page-service.ts     → page CRUD + content
 *   - onenote-page-update-service.ts → page updates
 */
export {
  listOneNoteNotebooks,
  createOneNoteNotebook,
  getOneNoteNotebook,
  updateOneNoteNotebook,
  ensureWorkspaceOneNoteNotebook,
  deleteOneNoteNotebook,
} from "@/features/onenote/server/onenote-notebook-service";

export { OneNoteNotebookNotFoundInDriveError } from "@/features/onenote/server/onenote-errors";

export {
  listOneNoteSections,
  createOneNoteSection,
  deleteOneNoteSection,
} from "@/features/onenote/server/onenote-section-service";

export {
  listOneNotePagesForSection,
  getOneNotePageContent,
  createOneNotePage,
} from "@/features/onenote/server/onenote-page-service";

export {
  deleteOneNotePage,
  updateOneNotePageTitle,
  updateOneNotePageContent,
  updateOneNotePageHtmlContent,
} from "@/features/onenote/server/onenote-page-update-service";
