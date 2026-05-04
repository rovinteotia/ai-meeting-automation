import { authProxy } from "@/features/auth/server/proxy-config";

export default authProxy;
export const config = {
  matcher: ["/((?!api/auth|login|_next/static|_next/image|.*\\..*$).*)"],
};
