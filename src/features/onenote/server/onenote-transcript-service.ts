import "server-only";

import {
  createOneNoteNotebook,
  listOneNoteNotebooks,
} from "./onenote-notebook-service";
import {
  listOneNoteSections,
  createOneNoteSection,
} from "./onenote-section-service";
import { createOneNotePage, updateOneNotePageContent } from "./onenote-page-service";
import {
  buildOneNoteHtmlPage,
} from "@/features/onenote/lib/onenote-html-builder";
import type { OutlookEvent } from "@/features/meetings/types";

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
  await createOneNotePage(accessToken, { sectionId, title: pageTitle, htmlContent });
}




