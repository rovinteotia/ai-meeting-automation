import "server-only";

import {
  createOneNoteNotebook,
  listOneNoteNotebooks,
} from "./onenote-notebook-service";
import {
  listOneNoteSections,
  createOneNoteSection,
  sanitizeOneNoteSectionName,
} from "./onenote-section-service";
import {
  createOneNotePage,
  listOneNotePagesForSection,
} from "./onenote-page-service";
import { updateOneNotePageContent } from "./onenote-page-update-service";
import type { OneNotePageSummary } from "@/features/onenote/types";

export async function ensureTranscriptOneNoteSection(
  accessToken: string,
  sectionName: "Daily" | "Weekly" | "Monthly"
): Promise<string> {
  const notebooks = await listOneNoteNotebooks(accessToken);
  let transcriptNotebook = notebooks.find(n => n.displayName === "Transcripts");
  
  if (!transcriptNotebook) {
    transcriptNotebook = await createOneNoteNotebook(accessToken, { displayName: "Transcripts" });
  }

  const sections = await listOneNoteSections(accessToken, transcriptNotebook.id);
  let section = sections.find(s => s.displayName === sectionName);
  
  if (!section) {
    section = await createOneNoteSection(accessToken, { 
      notebookId: transcriptNotebook.id, 
      displayName: sectionName 
    });
  }

  return section.id;
}

export async function publishTranscriptToOneNote(
  accessToken: string,
  category: "Daily" | "Weekly" | "Monthly",
  title: string,
  htmlContent: string
): Promise<void> {
  const sectionId = await ensureTranscriptOneNoteSection(accessToken, category);
  const page = await createOneNotePage(accessToken, { sectionId, title });
  await updateOneNotePageContent(accessToken, { pageId: page.id, content: htmlContent });
}

export async function ensureCustomTranscriptOneNoteSection(
  accessToken: string,
  sectionName: string
): Promise<string> {
  const safeName = sanitizeOneNoteSectionName(sectionName);
  const notebooks = await listOneNoteNotebooks(accessToken);
  let transcriptNotebook = notebooks.find(n => n.displayName === "Transcripts");
  
  if (!transcriptNotebook) {
    transcriptNotebook = await createOneNoteNotebook(accessToken, { displayName: "Transcripts" });
  }

  const sections = await listOneNoteSections(accessToken, transcriptNotebook.id);
  let section = sections.find(s => s.displayName === safeName);
  
  if (!section) {
    section = await createOneNoteSection(accessToken, { 
      notebookId: transcriptNotebook.id, 
      displayName: safeName,
    });
  }

  return section.id;
}

export async function publishWeeklyTranscriptToOneNote(
  accessToken: string,
  sectionName: string,
  pageTitle: string,
  htmlContent: string,
  existingPageId?: string,
  sectionIdOverride?: string
): Promise<void> {
  const sectionId = sectionIdOverride ?? (await getWeeklyTranscriptPageState(accessToken, sectionName, pageTitle)).sectionId;

  if (existingPageId) {
    const { updateOneNotePageHtmlContent } = await import("./onenote-page-update-service");
    const { invalidateOneNoteCache } = await import("./onenote-runtime-cache");
    const { getOneNoteCacheKey } = await import("./onenote-mappers");

    try {
      await updateOneNotePageHtmlContent(accessToken, { pageId: existingPageId, content: htmlContent });
      // Invalidate the page-content cache so the UI fetches the fresh HTML immediately
      invalidateOneNoteCache(getOneNoteCacheKey("page-content", accessToken, existingPageId));
    } catch (error) {
      const { logErrorTrace } = await import("@/shared/observability/error-trace");
      logErrorTrace("Weekly sync failed to update existing page via PATCH, falling back to CREATE", error, { pageTitle, existingPageId });
      
      // Fallback: If PATCH fails (e.g. ghost page), create a new one.
      await createOneNotePage(accessToken, { sectionId, title: pageTitle, htmlContent });
      invalidateOneNoteCache(getOneNoteCacheKey("pages", accessToken, sectionId));
    }
  } else {
    // Completely new page
    await createOneNotePage(accessToken, { sectionId, title: pageTitle, htmlContent });
    
    const { invalidateOneNoteCache } = await import("./onenote-runtime-cache");
    const { getOneNoteCacheKey } = await import("./onenote-mappers");
    invalidateOneNoteCache(getOneNoteCacheKey("pages", accessToken, sectionId));
  }
}

export async function getWeeklyTranscriptPageState(
  accessToken: string,
  sectionName: string,
  pageTitle: string
): Promise<{ sectionId: string; existingPage: OneNotePageSummary | null }> {
  const sectionId = await ensureCustomTranscriptOneNoteSection(accessToken, sectionName);
  const existingPages = await listOneNotePagesForSection(accessToken, sectionId);
  const normalizedTitle = pageTitle.trim().toLowerCase();
  const existingPage = existingPages.find(
    (page) => page.title.trim().toLowerCase() === normalizedTitle
  ) ?? null;

  return { sectionId, existingPage };
}
