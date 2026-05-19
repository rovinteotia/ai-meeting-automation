import "server-only";

import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";

import { withDashboardSession } from "@/features/auth/server/session";
import { OneNotePermissionError } from "@/features/onenote/server/onenote.errors";
import {
  getOneNoteNotebook,
  listOneNotePagesForSection,
  listOneNoteSections,
} from "@/features/onenote/server/onenote.service";
import type {
  OneNoteNotebookSummary,
  OneNotePageSummary,
  OneNoteSectionSummary,
} from "@/features/onenote/types/onenote.types";
import { logErrorTrace } from "@/shared/observability/error-trace";

export interface NotebookDetailsPageData {
  notebook: OneNoteNotebookSummary;
  sections: OneNoteSectionSummary[];
  selectedSection: OneNoteSectionSummary | null;
  pages: OneNotePageSummary[];
  selectedPage: OneNotePageSummary | null;
  loadError: string | null;
}

export async function getNotebookDetailsPageData(
  notebookId: string,
  sectionParam?: string
): Promise<NotebookDetailsPageData> {
  noStore();

  return withDashboardSession(async (session) => {
    try {
      const notebook = await getOneNoteNotebook(session.accessToken, notebookId);

      if (!notebook) {
        notFound();
      }

      const sections = await listOneNoteSections(session.accessToken, notebookId);
      const selectedSection =
        sections.find((section) => section.id === sectionParam) ?? sections[0] ?? null;
      const pages = selectedSection
        ? await listOneNotePagesForSection(session.accessToken, selectedSection.id)
        : [];
      const selectedPage = pages[0] ?? null;

      return {
        notebook,
        sections,
        selectedSection,
        pages,
        selectedPage,
        loadError: null,
      };
    } catch (error) {
      if (error instanceof OneNotePermissionError) {
        return {
          notebook: {
            id: notebookId,
            displayName: "Notebook",
            webUrl: null,
            clientUrl: null,
            createdDateTime: null,
            lastModifiedDateTime: null,
            isDefault: false,
            isShared: false,
            sectionCount: 0,
          },
          sections: [],
          selectedSection: null,
          pages: [],
          selectedPage: null,
          loadError: error.message,
        };
      }

      logErrorTrace("getNotebookDetailsPageData failed", error, { notebookId, sectionParam });
      return {
        notebook: {
          id: notebookId,
          displayName: "Notebook",
          webUrl: null,
          clientUrl: null,
          createdDateTime: null,
          lastModifiedDateTime: null,
          isDefault: false,
          isShared: false,
          sectionCount: 0,
        },
        sections: [],
        selectedSection: null,
        pages: [],
        selectedPage: null,
        loadError: "We could not load this notebook right now.",
      };
    }
  });
}
