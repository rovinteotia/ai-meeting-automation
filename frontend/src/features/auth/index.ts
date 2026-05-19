export { default as LoginPage, metadata } from "./components/LoginPage";
export { authOptions } from "./server/auth-options";
export { getAuthSession, redirectAuthenticatedUser, withDashboardSession, requireDashboardSession } from "./server/session";
export { authProxy } from "./server/proxy-config";
