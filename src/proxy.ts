import { authProxy } from "@/features/auth/server/proxy-config";

export default authProxy;

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/calendar/:path*",
    "/projects/:path*",
    "/tasks/:path*",
    "/onedrive/:path*",
    "/settings/:path*",
  ],
};
