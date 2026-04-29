import NextAuth from "next-auth";

declare module "next-auth" {
  interface Session {
    /** Azure AD access token forwarded from the JWT callback. */
    accessToken?: string;
    /** Set to "RefreshAccessTokenError" when the refresh token has expired. */
    error?: string;
  }
}
