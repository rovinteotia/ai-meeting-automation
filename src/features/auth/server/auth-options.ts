import "server-only";

import type { NextAuthOptions } from "next-auth";
import type { JWT } from "next-auth/jwt";
import AzureADProvider from "next-auth/providers/azure-ad";
import { ROUTES } from "@/shared/config/constants";
import { authEnv } from "@/shared/config/env";
import { logErrorTrace } from "@/shared/observability/error-trace";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Shape of our custom JWT token fields. */
interface AppJWT {
  accessToken?: string;
  accessTokenExpires?: number;
  refreshToken?: string;
  error?: string;
}

// ---------------------------------------------------------------------------
// Token Refresh
// ---------------------------------------------------------------------------

/**
 * Exchanges a refresh token for a new access token via the Azure AD
 * OAuth 2.0 token endpoint.
 *
 * On success, returns an updated token object.
 * On failure, returns the existing token with `error: "RefreshAccessTokenError"`,
 * which the session callback propagates to `session.error` so that server
 * components can detect and redirect to re-authentication.
 */
async function refreshAccessToken(token: AppJWT): Promise<JWT> {
  try {
    const url = `https://login.microsoftonline.com/${authEnv.AZURE_TENANT_ID}/oauth2/v2.0/token`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: authEnv.AZURE_CLIENT_ID,
        client_secret: authEnv.MICROSOFT_CLIENT_SECRET,
        grant_type: "refresh_token",
        refresh_token: token.refreshToken!,
      }),
    });

    const refreshedTokens = await response.json();

    if (!response.ok) {
      throw refreshedTokens;
    }

    return {
      ...token,
      accessToken: refreshedTokens.access_token,
      // expires_in is in seconds; convert to ms
      accessTokenExpires: Date.now() + refreshedTokens.expires_in * 1000,
      // Fall back to the old refresh token if Microsoft doesn't issue a new one
      refreshToken: refreshedTokens.refresh_token ?? token.refreshToken,
      error: undefined,
    };
  } catch (error) {
    logErrorTrace("Failed to refresh access token", error);
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }
}

// ---------------------------------------------------------------------------
// NextAuth Configuration
// ---------------------------------------------------------------------------

export const authOptions: NextAuthOptions = {
  providers: [
    AzureADProvider({
      clientId: authEnv.AZURE_CLIENT_ID,
      clientSecret: authEnv.MICROSOFT_CLIENT_SECRET,
      tenantId: authEnv.AZURE_TENANT_ID,
      authorization: {
        params: {
          scope:
            "openid profile email offline_access User.Read Chat.Read OnlineMeetings.Read OnlineMeetingTranscript.Read.All Calendars.Read Notes.ReadWrite",
        },
      },
    }),
  ],

  session: {
    strategy: "jwt",
    // Session cookie lifetime: 24 hours. Users must re-authenticate after this.
    maxAge: 24 * 60 * 60,
  },

  callbacks: {
    async jwt({ token, account, user }) {
      // â”€â”€ Initial sign-in: populate token from the OAuth response â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
      if (account && user) {
        return {
          ...token,
          accessToken: account.access_token,
          // account.expires_at is in seconds; convert to ms
          accessTokenExpires: account.expires_at
            ? account.expires_at * 1000
            : Date.now() + 3600 * 1000,
          refreshToken: account.refresh_token,
        };
      }

      const appToken = token as AppJWT;

      // â”€â”€ Token still valid (with 5-minute proactive buffer) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
      if (Date.now() < (appToken.accessTokenExpires ?? 0) - 5 * 60 * 1000) {
        return token;
      }

      // â”€â”€ Token expired â€” attempt silent refresh â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
      return refreshAccessToken(appToken);
    },

    async session({ session, token }) {
      const appToken = token as AppJWT;
      // Propagate token fields into the session object for server components
      session.accessToken = appToken.accessToken;
      session.error = appToken.error;
      return session;
    },
  },

  pages: {
    signIn: ROUTES.LOGIN,
  },

  secret: authEnv.NEXTAUTH_SECRET,
};

