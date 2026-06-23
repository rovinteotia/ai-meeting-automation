import "server-only";
import { withAuth } from "next-auth/middleware";
import { ROUTES } from "@/shared/config/constants";

export const authProxy = withAuth({
  callbacks: {
    authorized: ({ token }) =>
      Boolean(token?.accessToken) && token?.error !== "RefreshAccessTokenError",
  },
  pages: {
    signIn: ROUTES.LOGIN,
  },
});

