export { default } from "next-auth/middleware";

export const config = {
  // Protect all routes except auth, static files, and images
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};
