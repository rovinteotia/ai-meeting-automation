import "server-only";

import { authEnv } from "@/shared/config/env";
import { logErrorTrace } from "@/shared/observability/error-trace";

type NextAuthAccountRow = {
  id: string;
  access_token: string | null;
  refresh_token: string | null;
  expires_at: number | null;
  users?: { email?: string | null } | Array<{ email?: string | null }> | null;
};

export type CronSyncTarget = {
  email: string;
  accessToken: string;
};

const AZURE_TOKEN_ENDPOINT = `https://login.microsoftonline.com/${authEnv.AZURE_TENANT_ID}/oauth2/v2.0/token`;
const ACCESS_TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;

async function refreshAccessToken(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}> {
  const response = await fetch(AZURE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: authEnv.AZURE_CLIENT_ID,
      client_secret: authEnv.MICROSOFT_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(typeof payload?.error_description === "string" ? payload.error_description : "Failed to refresh access token");
  }

  return {
    accessToken: String(payload.access_token ?? ""),
    refreshToken: String(payload.refresh_token ?? refreshToken),
    expiresAt: Date.now() + Number(payload.expires_in ?? 3600) * 1000,
  };
}

function extractEmail(row: NextAuthAccountRow): string | null {
  const user = Array.isArray(row.users) ? row.users[0] : row.users;
  return user?.email?.trim() || null;
}

export async function getCronSyncTargets(): Promise<CronSyncTarget[]> {
  const supabase: any = {
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }), order: () => ({ limit: () => ({}) }) }), in: () => ({}) }),
    upsert: () => ({ data: null, error: null }),
    delete: () => ({ eq: () => ({ data: null, error: null }) }),
    insert: () => ({ data: null, error: null }),
    update: () => ({ eq: () => ({ data: null, error: null }) })
  })
};
  const { data, error } = await supabase
    .schema("next_auth")
    .from("accounts")
    .select("id, access_token, refresh_token, expires_at, users!inner(email)")
    .eq("provider", "azure-ad");

  if (error) {
    logErrorTrace("Failed to load cron sync accounts", error);
    return [];
  }

  const rows = (data ?? []) as NextAuthAccountRow[];
  const targets: CronSyncTarget[] = [];

  for (const row of rows) {
    const email = extractEmail(row);
    const accessToken = await resolveAccessTokenForAccount(row);
    if (email && accessToken) {
      targets.push({ email, accessToken });
    }
  }

  return targets;
}

async function resolveAccessTokenForAccount(row: NextAuthAccountRow): Promise<string | null> {
  const accessToken = row.access_token?.trim();
  const refreshToken = row.refresh_token?.trim();
  const expiresAt = row.expires_at ? row.expires_at * 1000 : 0;

  if (accessToken && expiresAt > Date.now() + ACCESS_TOKEN_REFRESH_BUFFER_MS) {
    return accessToken;
  }

  if (!refreshToken) {
    return accessToken || null;
  }

  try {
    const refreshed = await refreshAccessToken(refreshToken);
    const supabase: any = {
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }), order: () => ({ limit: () => ({}) }) }), in: () => ({}) }),
    upsert: () => ({ data: null, error: null }),
    delete: () => ({ eq: () => ({ data: null, error: null }) }),
    insert: () => ({ data: null, error: null }),
    update: () => ({ eq: () => ({ data: null, error: null }) })
  })
};
    await supabase.schema("next_auth").from("accounts").update({
      access_token: refreshed.accessToken,
      refresh_token: refreshed.refreshToken,
      expires_at: Math.floor(refreshed.expiresAt / 1000),
    }).eq("id", row.id);
    return refreshed.accessToken;
  } catch (error) {
    logErrorTrace("Failed to refresh cron access token", error);
    return accessToken || null;
  }
}
