import "server-only";

import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";

import { withDashboardSession } from "@/features/auth/server/session";
import { OneNotePermissionError } from "@/features/onenote/server/onenote-errors";
import {
  getOneNoteNotebook,
  getOneNotePageContent,
  listOneNoteSections,
  listOneNotePagesForSection,
} from "@/features/onenote/server/onenote-service";
import type {
  NotebookDetailsPageData,
  OneNoteNotebookSummary,
  OneNotePageContent,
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
  notebookId: string,
  sectionParam?: string,
  pageParam?: string
): Promise<NotebookDetailsPageData> {
  noStore();

  return withDashboardSession(async (session) => {
    try {
      const [notebook, sections] = await Promise.all([
        getOneNoteNotebook(session.accessToken, notebookId),
        listOneNoteSections(session.accessToken, notebookId),
      ]);

      if (!notebook) {
        notFound();
      }

      const preferredSection = sectionParam
        ? sections.find((section) => section.id === sectionParam) ?? null
        : null;
      const selectedSection = preferredSection ?? sections[0] ?? null;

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
        sections,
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
          notebook: createFallbackNotebook(notebookId),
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
        notebookId,
        sectionParam,
        pageParam,
      });
      return {
        notebook: createFallbackNotebook(notebookId),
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
