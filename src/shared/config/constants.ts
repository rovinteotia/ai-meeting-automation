export const APP_CONFIG = {
  NAME: "Workspace.AI",
  DESCRIPTION:
    "A production-grade workspace for exploring AI initiatives, meetings, and Microsoft Teams project signals.",
  VERSION: "0.1.0",
  ONENOTE_NOTEBOOK: "Workspace.AI Notebook",
  ONEDRIVE_FOLDER: "Meeting Summaries",
  TRANSCRIPTS_FOLDER: "Transcripts",
  TASKS_FOLDER: "Tasks",
} as const;

export const APP_LOG_PREFIX = `[${APP_CONFIG.NAME}]` as const;

export const ROUTES = {
  DASHBOARD: "/dashboard",
  CALENDAR: "/calendar",
  PROJECTS: "/projects",
  TASKS: "/tasks",
  RISK_ITEMS: "/risk-items",
  NOTEBOOK: "/notebook",
  /** @deprecated Use NOTEBOOK. Kept for backward compat with onenote notebook routes. */
  NOTEBOOK_DETAIL: "/notebook",
  ONEDRIVE: "/onedrive",
  ONEDRIVE_FOLDER: "/onedrive/folder",
  LOGIN: "/login",
  AUTH_SIGN_IN: "/api/auth/signin",
} as const;

export const API = {
  GRAPH_BASE_URL: "https://graph.microsoft.com/v1.0",
} as const;
