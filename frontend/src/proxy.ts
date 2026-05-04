import { withAuth } from "next-auth/middleware";
import { ROUTES } from "@/config/constants";

export default withAuth({
  pages: {
    signIn: ROUTES.LOGIN,
  },
});

export const config = {
  matcher: [
    "/((?!api/auth|login|_next/static|_next/image|.*\\..*$).*)",
  ],
};
