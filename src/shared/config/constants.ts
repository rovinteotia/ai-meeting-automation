export const APP_CONFIG = {
  NAME: "Workspace.AI",
  DESCRIPTION:
    "A production-grade workspace for exploring AI initiatives, meetings, and Microsoft Teams project signals.",
  VERSION: "0.1.0",
  ONENOTE_NOTEBOOK: "Workspace.AI Notebook",
  ONEDRIVE_FOLDER: "Meeting Summaries",
  TRANSCRIPTS_FOLDER: "Transcripts",
  TASKS_FOLDER: "Tasks",
  ONENOTE_PUBLISHING_ENABLED: false,
  DEFAULT_TRANSCRIPT_NOTEBOOK_LABEL: "Workspace.AI Transcript Summaries",
} as const;

export const APP_LOG_PREFIX = `[${APP_CONFIG.NAME}]` as const;

export const ROUTES = {
  FEEDS: "/feeds",
  PROJECTS: "/projects",
  TASKS: "/tasks",
  NOTEBOOK: "/notebook",
  /** @deprecated Use NOTEBOOK. Kept for backward compat with onenote notebook routes. */
  NOTEBOOK_DETAIL: "/notebook",
  ONEDRIVE: "/onedrive",
  ONEDRIVE_FOLDER: "/onedrive/folder",
  EVALUATION: "/evaluation",
  DEVELOPMENT_PLAN: "/development-plan",
  LOGIN: "/login",
  AUTH_SIGN_IN: "/api/auth/signin",
} as const;

export const API = {
  GRAPH_BASE_URL: "https://graph.microsoft.com/v1.0",
} as const;
