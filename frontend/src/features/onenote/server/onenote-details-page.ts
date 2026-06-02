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
      let pages: OneNotePageSummary[] = [];
      let pagesError: string | null = null;
      let selectedPage: OneNotePageSummary | null = null;
      let selectedPageContent: OneNotePageContent | null = null;
      let pageError: string | null = null;

      if (selectedSection) {
        try {
          pages = await listOneNotePagesForSection(session.accessToken, selectedSection.id);

          const preferredPage = pageParam
            ? pages.find((page) => page.id === pageParam) ?? null
            : null;
          selectedPage = preferredPage ?? pages[0] ?? null;
        } catch (error) {
          pagesError = "We could not load pages for this section right now.";
          logErrorTrace("getNotebookDetailsPageData pages failed", error, {
            notebookId,
            sectionId: selectedSection.id,
            pageParam,
          });
        }
      }

      if (selectedPage) {
        try {
          selectedPageContent = await getOneNotePageContent(
            session.accessToken,
            selectedPage.id
          );

          if (!selectedPageContent) {
            pageError = "The selected page could not be found.";
          }
        } catch (error) {
          pageError = "We could not load this page right now.";
          logErrorTrace("getNotebookDetailsPageData page failed", error, {
            notebookId,
            sectionId: selectedSection?.id ?? null,
            pageId: selectedPage.id,
          });
        }
      }

      return {
        notebook,
        sections,
        pages,
        selectedSection,
        selectedPage,
        selectedPageContent,
        loadError: null,
        pagesError,
        pageError,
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
