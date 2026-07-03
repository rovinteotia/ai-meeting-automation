import "server-only";

import type { CookiesOptions, NextAuthOptions } from "next-auth";
import type { JWT } from "next-auth/jwt";
import AzureADProvider from "next-auth/providers/azure-ad";
import { SupabaseAdapter } from "@auth/supabase-adapter";
import { ROUTES } from "@/shared/config/constants";
import { authEnv } from "@/shared/config/env";
import { logErrorTrace } from "@/shared/observability/error-trace";

interface AppJWT {
  accessToken?: string;
  accessTokenExpires?: number;
  refreshToken?: string;
  error?: string;
}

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
      accessTokenExpires: Date.now() + refreshedTokens.expires_in * 1000,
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

const isSecure = process.env.NODE_ENV === "production" || !!process.env.VERCEL;

function teamsCompatibleCookies(): Partial<CookiesOptions> {
  const sameSitePolicy = isSecure ? "none" : "lax";

  return {
    sessionToken: {
      name: `${isSecure ? "__Secure-" : ""}next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: sameSitePolicy,
        secure: isSecure,
        path: "/",
      },
    },
    callbackUrl: {
      name: `${isSecure ? "__Secure-" : ""}next-auth.callback-url`,
      options: {
        httpOnly: true,
        sameSite: sameSitePolicy,
        secure: isSecure,
        path: "/",
      },
    },
    csrfToken: {
      name: `${isSecure ? "__Secure-" : ""}next-auth.csrf-token`,
      options: {
        httpOnly: true,
        sameSite: sameSitePolicy,
        secure: isSecure,
        path: "/",
      },
    },
    pkceCodeVerifier: {
      name: `${isSecure ? "__Secure-" : ""}next-auth.pkce.code_verifier`,
      options: {
        httpOnly: true,
        sameSite: sameSitePolicy,
        secure: isSecure,
        path: "/",
      },
    },
  };
}

export const authOptions: NextAuthOptions = {
  adapter: SupabaseAdapter({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    secret: process.env.SUPABASE_SERVICE_ROLE_KEY!,
  }),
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
    maxAge: 24 * 60 * 60,
  },

  cookies: teamsCompatibleCookies(),

  callbacks: {
    async jwt({ token, account, user }) {
      if (account && user) {
        return {
          ...token,
          accessToken: account.access_token,
          accessTokenExpires: account.expires_at
            ? account.expires_at * 1000
            : Date.now() + 3600 * 1000,
          refreshToken: account.refresh_token,
        };
      }

      const appToken = token as AppJWT;

      if (Date.now() < (appToken.accessTokenExpires ?? 0) - 5 * 60 * 1000) {
        return token;
      }

      return refreshAccessToken(appToken);
    },

    async session({ session, token }) {
      const appToken = token as AppJWT;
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
