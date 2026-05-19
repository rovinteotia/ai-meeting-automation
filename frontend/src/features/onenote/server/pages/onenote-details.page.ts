import "server-only";

import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";

import { withDashboardSession } from "@/features/auth/server/session";
import { OneNotePermissionError } from "@/features/onenote/server/onenote.errors";
import {
  getOneNoteNotebook,
  listOneNoteSections,
} from "@/features/onenote/server/onenote.service";
import type {
  OneNoteNotebookSummary,
  OneNoteSectionSummary,
} from "@/features/onenote/types/onenote.types";
import { logErrorTrace } from "@/shared/observability/error-trace";

export interface NotebookDetailsPageData {
  notebook: OneNoteNotebookSummary;
  sections: OneNoteSectionSummary[];
  selectedSection: OneNoteSectionSummary | null;
  loadError: string | null;
}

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
  sectionParam?: string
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

      return {
        notebook,
        sections,
        selectedSection,
        loadError: null,
      };
    } catch (error) {
      if (error instanceof OneNotePermissionError) {
        return {
          notebook: createFallbackNotebook(notebookId),
          sections: [],
          selectedSection: null,
          loadError: error.message,
        };
      }

      logErrorTrace("getNotebookDetailsPageData failed", error, { notebookId, sectionParam });
      return {
        notebook: createFallbackNotebook(notebookId),
        sections: [],
        selectedSection: null,
        loadError: "We could not load this notebook right now.",
      };
    }
  });
}
