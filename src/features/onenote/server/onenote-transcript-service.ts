import "server-only";

import {
  ensureWorkspaceOneNoteNotebook,
  createOneNoteNotebook,
  listOneNoteNotebooks,
} from "./onenote-notebook-service";
import {
  listOneNoteSections,
  createOneNoteSection,
} from "./onenote-section-service";
import { createOneNotePage, updateOneNotePageContent } from "./onenote-page-service";

export async function ensureTranscriptOneNoteSection(
  accessToken: string,
  sectionName: "Daily" | "Weekly" | "Monthly"
): Promise<string> {
  // Find or create "Transcripts" notebook
  const notebooks = await listOneNoteNotebooks(accessToken);
  let transcriptNotebook = notebooks.find(n => n.displayName === "Transcripts");
  
  if (!transcriptNotebook) {
    transcriptNotebook = await createOneNoteNotebook(accessToken, { displayName: "Transcripts" });
  }

  // Find or create section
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
  
  // Create an empty page with the title
  const page = await createOneNotePage(accessToken, { sectionId, title });
  
  // Update its content with the full HTML
  await updateOneNotePageContent(accessToken, { pageId: page.id, content: htmlContent });
}
