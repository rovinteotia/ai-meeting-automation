import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/shared/config/env";

let supabaseAdmin: SupabaseClient | null = null;

/**
 * Returns a singleton Supabase admin client.
 *
 * Using a singleton avoids creating a new HTTP connection pool on every call,
 * which reduces memory usage and improves throughput under concurrent load.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(
      supabaseEnv.NEXT_PUBLIC_SUPABASE_URL,
      supabaseEnv.SUPABASE_SERVICE_ROLE_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }

  return supabaseAdmin;
}
