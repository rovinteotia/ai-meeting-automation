import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import { OneNotePermissionError } from "@/features/onenote/server/onenote-errors";
import {
  ensureWorkspaceOneNoteNotebook,
  listOneNoteNotebooks,
} from "@/features/onenote/server/onenote-service";
import type { OneNoteNotebookSummary } from "@/features/onenote/types";
import { APP_CONFIG } from "@/shared/config/constants";
import { logErrorTrace } from "@/shared/observability/error-trace";

export interface NotebookPageData {
  notebooks: OneNoteNotebookSummary[];
  workspaceNotebookName: string;
  loadError: string | null;
}

export async function getNotebookPageData(defer = false): Promise<NotebookPageData> {
  if (defer) {
    return {
      notebooks: [],
      workspaceNotebookName: APP_CONFIG.ONENOTE_NOTEBOOK,
      loadError: null,
    };
  }

  return withDashboardSession(async (session) => {
    try {
      if (!APP_CONFIG.ONENOTE_PUBLISHING_ENABLED) {
        return {
          notebooks: [{
            id: "db-backed-transcripts",
            displayName: APP_CONFIG.DEFAULT_TRANSCRIPT_NOTEBOOK_LABEL,
            webUrl: null,
            clientUrl: null,
            createdDateTime: null,
            lastModifiedDateTime: null,
            isDefault: false,
            isShared: false,
            sectionCount: null,
          }],
          workspaceNotebookName: APP_CONFIG.DEFAULT_TRANSCRIPT_NOTEBOOK_LABEL,
          loadError: null,
        };
      }

      const notebooks = await listOneNoteNotebooks(session.accessToken);
      const workspaceNotebook = await ensureWorkspaceOneNoteNotebook(
        session.accessToken,
        notebooks
      );
      const notebookItems = notebooks.some(
        (notebook) => notebook.id === workspaceNotebook.id
      )
        ? notebooks
        : [...notebooks, workspaceNotebook].sort((left, right) =>
            left.displayName.localeCompare(right.displayName)
          );

      return {
        notebooks: notebookItems,
        workspaceNotebookName: APP_CONFIG.ONENOTE_NOTEBOOK,
        loadError: null,
      };
    } catch (error) {
      if (error instanceof OneNotePermissionError) {
        return {
          notebooks: [],
          workspaceNotebookName: APP_CONFIG.ONENOTE_NOTEBOOK,
          loadError: error.message,
        };
      }

      logErrorTrace("getNotebookPageData failed", error);
      return {
        notebooks: [],
        workspaceNotebookName: APP_CONFIG.ONENOTE_NOTEBOOK,
        loadError: "We could not load your OneNote notebooks right now.",
      };
    }
  });
}
