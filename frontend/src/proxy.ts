// proxy.ts — replaces the deprecated middleware.ts convention in Next.js 16.x
// Ref: https://nextjs.org/docs/messages/middleware-to-proxy
//
// This proxy runs at the Edge before any page or API route is reached.
// It delegates auth protection to NextAuth's withAuth helper, which checks
// for a valid JWT session cookie and redirects unauthenticated users to /login.

import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: {
    signIn: "/login",
  },
});

export const config = {
  // Protect all routes except the NextAuth API, static assets, and login page.
  matcher: ["/((?!api/auth|login|_next/static|_next/image|favicon.ico).*)"],
};
