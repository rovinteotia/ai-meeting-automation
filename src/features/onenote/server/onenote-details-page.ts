import "server-only";

import { notFound } from "next/navigation";

import { withDashboardSession } from "@/features/auth/server/session";
import { OneNotePermissionError } from "@/features/onenote/server/onenote-errors";
import {
  getOneNoteNotebook,
  listOneNoteSections,
  listOneNoteNotebooks,
} from "@/features/onenote/server/onenote-service";
import type {
  NotebookDetailsPageData,
  OneNoteNotebookSummary,
  OneNotePageSummary,
} from "@/features/onenote/types";
import { logErrorTrace } from "@/shared/observability/error-trace";

function createFallbackNotebook(notebookId: string): OneNoteNotebookSummary {
  return {
    id: notebookId,
    displayName: "Notebook",
    webUrl: null,
    clientUrl: null,
    createdDateTime: null,
    lastModifiedDateTime: null,
    isDefault: false,
    isShared: false,
    sectionCount: null,
  };
}

export async function getNotebookDetailsPageData(
  notebookName: string,
  sectionParam?: string,
  pageParam?: string
): Promise<NotebookDetailsPageData> {
  return withDashboardSession(async (session) => {
    try {
      const { APP_CONFIG } = await import("@/shared/config/constants");
      let notebook, sections;

      if (APP_CONFIG.ONENOTE_PUBLISHING_ENABLED) {
        const notebooks = await listOneNoteNotebooks(session.accessToken);
        notebook = notebooks.find((n) => n.displayName === notebookName);
        
        // Fallback: The backend creates the notebook as APP_CONFIG.TRANSCRIPTS_FOLDER ("Transcripts")
        // but the UI links to it as APP_CONFIG.DEFAULT_TRANSCRIPT_NOTEBOOK_LABEL.
        if (!notebook && notebookName === APP_CONFIG.DEFAULT_TRANSCRIPT_NOTEBOOK_LABEL) {
          notebook = notebooks.find((n) => n.displayName === APP_CONFIG.TRANSCRIPTS_FOLDER);
        }

        if (notebook) {
          sections = await listOneNoteSections(session.accessToken, notebook.id);
        }
      } else {
        const { listDistinctSeries } = await import("@/features/meetings/server/weekly-transcript-store");
        const userEmail = session.user?.email;
        if (!userEmail) throw new Error("Unauthorized");
        const series = await listDistinctSeries(userEmail);
        notebook = createFallbackNotebook("db-backed-transcripts");
        notebook.displayName = APP_CONFIG.DEFAULT_TRANSCRIPT_NOTEBOOK_LABEL;
        sections = series.map((s) => ({
          id: s.series_key,
          displayName: s.section_name,
          webUrl: null,
          clientUrl: null,
          createdDateTime: null,
          lastModifiedDateTime: null,
        }));
      }

      if (!notebook) {
        notFound();
      }

      const preferredSection = sectionParam
        ? sections?.find((section) => section.displayName === sectionParam) ?? null
        : null;
      const selectedSection = preferredSection ?? sections?.[0] ?? null;

      // We defer pages list and page content loading to the client to optimize performance,
      // preventing sequential blocking Graph API requests (especially on transient timeouts)
      // from blocking the initial page render.
      const selectedPage: OneNotePageSummary | null = pageParam
        ? {
            id: pageParam,
            title: "Loading...",
            webUrl: null,
            clientUrl: null,
            createdDateTime: null,
            lastModifiedDateTime: null,
          }
        : null;

      return {
        notebook,
        sections: sections ?? [],
        pages: [],
        selectedSection,
        selectedPage,
        selectedPageContent: null,
        loadError: null,
        pagesError: null,
        pageError: null,
      };
    } catch (error) {
      if (error instanceof OneNotePermissionError) {
        return {
          notebook: createFallbackNotebook("db-backed-transcripts"),
          sections: [],
          pages: [],
          selectedSection: null,
          selectedPage: null,
          selectedPageContent: null,
          loadError: error.message,
          pagesError: null,
          pageError: null,
        };
      }

      logErrorTrace("getNotebookDetailsPageData failed", error, {
        notebookName,
        sectionParam,
        pageParam,
      });
      return {
        notebook: createFallbackNotebook("db-backed-transcripts"),
        sections: [],
        pages: [],
        selectedSection: null,
        selectedPage: null,
        selectedPageContent: null,
        loadError: "We could not load this notebook right now.",
        pagesError: null,
        pageError: null,
      };
    }
  });
}
