import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getServerEnv } from "@/lib/validation/env.server";

import type { Database } from "./database.types";

// This client bypasses RLS. It is server-only and is limited to trusted actions such as audit writes.
export function createSupabaseAdminClient() {
  const environment = getServerEnv();
  return createClient<Database>(
    environment.NEXT_PUBLIC_SUPABASE_URL,
    environment.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
