import { withAuth } from "next-auth/middleware";
import { ROUTES } from "@/config/constants";

export const authProxy = withAuth({
  pages: {
    signIn: ROUTES.LOGIN,
  },
});
