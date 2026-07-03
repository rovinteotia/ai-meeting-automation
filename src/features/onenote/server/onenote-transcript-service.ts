import "server-only";

import {
  createOneNoteNotebook,
  listOneNoteNotebooks,
} from "./onenote-notebook-service";
import {
  listOneNoteSections,
  createOneNoteSection,
} from "./onenote-section-service";
import {
  createOneNotePage,
  listOneNotePagesForSection,
  updateOneNotePageContent,
  updateOneNotePageHtmlContent,
  updateOneNotePageTitle,
} from "./onenote-page-service";
import { invalidateOneNoteCache } from "./onenote-runtime-cache";
import { getOneNoteCacheKey } from "@/features/onenote/server/onenote-mappers";

function invalidateSectionPageListCache(accessToken: string, sectionId: string): void {
  invalidateOneNoteCache(getOneNoteCacheKey("pages", accessToken, sectionId));
}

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
  invalidateSectionPageListCache(accessToken, sectionId);
}

export async function ensureCustomTranscriptOneNoteSection(
  accessToken: string,
  sectionName: string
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

export async function publishWeeklyTranscriptToOneNote(
  accessToken: string,
  meetingSubject: string,
  pageTitle: string,
  htmlContent: string
): Promise<void> {
  const sectionId = await ensureCustomTranscriptOneNoteSection(accessToken, meetingSubject);
  const existingPages = await listOneNotePagesForSection(accessToken, sectionId);
  const existingPage = existingPages.find(page => page.title.trim().toLowerCase() === pageTitle.trim().toLowerCase());
  const untitledPage = existingPage
    ? null
    : existingPages.find(page => page.title.trim().toLowerCase() === "untitled page");

  if (existingPage) {
    await updateOneNotePageHtmlContent(accessToken, { pageId: existingPage.id, content: htmlContent });
    invalidateSectionPageListCache(accessToken, sectionId);
    return;
  }

  if (untitledPage) {
    try {
      await updateOneNotePageTitle(accessToken, { pageId: untitledPage.id, title: pageTitle });
      await updateOneNotePageHtmlContent(accessToken, { pageId: untitledPage.id, content: htmlContent });
      invalidateSectionPageListCache(accessToken, sectionId);
      return;
    } catch {
      // Untitled page may no longer exist; fall through to create a fresh page
    }
  }

  // Create a fresh page. The title is already embedded in the htmlContent, so
  // no separate updateOneNotePageTitle call is needed (it would 404 on a brand-new page).
  await createOneNotePage(accessToken, { sectionId, title: pageTitle, htmlContent });
  invalidateSectionPageListCache(accessToken, sectionId);
}
