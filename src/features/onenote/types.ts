interface OneNoteExternalLink {
  href: string;
}

export interface OneNoteSection {
  id: string;
  displayName?: string;
  createdDateTime?: string;
  lastModifiedDateTime?: string;
  pagesUrl?: string;
  links?: {
    oneNoteWebUrl?: OneNoteExternalLink;
    oneNoteClientUrl?: OneNoteExternalLink;
  };
  parentNotebook?: {
    id?: string;
    displayName?: string;
  };
}

export interface OneNoteNotebook {
  id: string;
  displayName: string;
  createdDateTime?: string;
  lastModifiedDateTime?: string;
  isDefault?: boolean;
  isShared?: boolean;
  links?: {
    oneNoteWebUrl?: OneNoteExternalLink;
    oneNoteClientUrl?: OneNoteExternalLink;
  };
  sections?: OneNoteSection[];
}

export interface OneNoteNotebookSummary {
  id: string;
  displayName: string;
  webUrl: string | null;
  clientUrl: string | null;
  createdDateTime: string | null;
  lastModifiedDateTime: string | null;
  isDefault: boolean;
  isShared: boolean;
  sectionCount: number | null;
}

export interface OneNoteSectionSummary {
  id: string;
  displayName: string;
  webUrl: string | null;
  clientUrl: string | null;
  createdDateTime: string | null;
  lastModifiedDateTime: string | null;
}

export interface OneNotePage {
  id: string;
  title?: string;
  createdDateTime?: string;
  lastModifiedDateTime?: string;
  links?: {
    oneNoteWebUrl?: OneNoteExternalLink;
    oneNoteClientUrl?: OneNoteExternalLink;
  };
}

export interface OneNotePageSummary {
  id: string;
  title: string;
  webUrl: string | null;
  clientUrl: string | null;
  createdDateTime: string | null;
  lastModifiedDateTime: string | null;
}

export interface OneNotePageContent {
  id: string;
  title: string;
  webUrl: string | null;
  clientUrl: string | null;
  createdDateTime: string | null;
  lastModifiedDateTime: string | null;
  contentText: string;
  /** Populated when the page content comes from the MongoDB DB (no OneNote Graph call). */
  dbRecord?: import("@/features/meetings/server/weekly-transcript-store").WeeklyTranscriptSummaryRecord;
}

export interface NotebookDetailsPageData {
  notebook: OneNoteNotebookSummary;
  sections: OneNoteSectionSummary[];
  pages: OneNotePageSummary[];
  selectedSection: OneNoteSectionSummary | null;
  selectedPage: OneNotePageSummary | null;
  selectedPageContent: OneNotePageContent | null;
  loadError: string | null;
  pagesError: string | null;
  pageError: string | null;
}

export interface CreateOneNoteNotebookInput {
  displayName: string;
}

export interface UpdateOneNoteNotebookInput {
  notebookId: string;
  displayName: string;
}

export interface DeleteOneNoteNotebookInput {
  notebookId: string;
  /** Display name of the notebook — required to locate it as a OneDrive DriveItem. */
  displayName: string;
}

export interface CreateOneNoteSectionInput {
  notebookId: string;
  displayName: string;
}

export interface DeleteOneNoteSectionInput {
  sectionId: string;
}

export type CreateOneNotePageInput = {
  sectionId: string;
  title: string;
  htmlContent?: string;
};

export interface DeleteOneNotePageInput {
  pageId: string;
}

export interface CreateOneNoteNotebookResult {
  success: boolean;
  notebook?: OneNoteNotebookSummary;
  error?: string;
  errorCode?: "forbidden" | "validation" | "service_unavailable" | "not_found_in_drive" | "unknown";
}

export interface UpdateOneNoteNotebookResult {
  success: boolean;
  notebook?: OneNoteNotebookSummary;
  error?: string;
  errorCode?: "forbidden" | "validation" | "service_unavailable" | "not_found_in_drive" | "unknown";
}

export interface DeleteOneNoteNotebookResult {
  success: boolean;
  error?: string;
  errorCode?: "forbidden" | "validation" | "service_unavailable" | "not_found_in_drive" | "unknown";
}

export interface CreateOneNoteSectionResult {
  success: boolean;
  section?: OneNoteSectionSummary;
  error?: string;
  errorCode?: "forbidden" | "validation" | "service_unavailable" | "not_found_in_drive" | "unknown";
}

export interface DeleteOneNoteSectionResult {
  success: boolean;
  deletedPageCount?: number;
  error?: string;
  errorCode?: "forbidden" | "validation" | "service_unavailable" | "not_found_in_drive" | "unknown";
}

export interface CreateOneNotePageResult {
  success: boolean;
  page?: OneNotePageSummary;
  error?: string;
  errorCode?: "forbidden" | "validation" | "service_unavailable" | "not_found_in_drive" | "unknown";
}

export interface DeleteOneNotePageResult {
  success: boolean;
  error?: string;
  errorCode?: "forbidden" | "validation" | "service_unavailable" | "not_found_in_drive" | "unknown";
}

export interface UpdateOneNotePageTitleInput {
  pageId: string;
  title: string;
}

export interface UpdateOneNotePageTitleResult {
  success: boolean;
  error?: string;
  errorCode?: "forbidden" | "validation" | "service_unavailable" | "not_found_in_drive" | "unknown";
}

export interface UpdateOneNotePageContentInput {
  pageId: string;
  content: string;
}

export interface UpdateOneNotePageContentResult {
  success: boolean;
  error?: string;
  errorCode?: "forbidden" | "validation" | "service_unavailable" | "not_found_in_drive" | "unknown";
}
