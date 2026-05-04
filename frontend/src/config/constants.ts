export const APP_CONFIG = {
  NAME: "Workspace.AI",
  DESCRIPTION:
    "A production-grade workspace for exploring AI initiatives, meetings, and Microsoft Teams project signals.",
  VERSION: "0.1.0",
} as const;

export const APP_LOG_PREFIX = `[${APP_CONFIG.NAME}]` as const;

export const ROUTES = {
  DASHBOARD: "/dashboard",
  CALENDAR: "/calendar",
  PROJECTS: "/projects",
  SETTINGS: "/settings",
  LOGIN: "/login",
  AUTH_SIGN_IN: "/api/auth/signin",
} as const;

export const API = {
  GRAPH_BASE_URL: "https://graph.microsoft.com/v1.0",
} as const;

export const SECURITY_HEADERS = [
  {
    key: "X-DNS-Prefetch-Control",
    value: "on",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
] as const;
