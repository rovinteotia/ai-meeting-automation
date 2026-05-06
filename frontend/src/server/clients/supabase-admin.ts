import "server-only";

import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/shared/config/env";

export function getSupabaseAdmin() {
  return createClient(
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
