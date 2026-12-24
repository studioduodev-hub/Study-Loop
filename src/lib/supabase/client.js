import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./env";

let cachedClient = null;

export function createClient() {
  if (cachedClient) return cachedClient;

  const env = getSupabaseEnv();
  if (!env) {
    return null;
  }

  cachedClient = createSupabaseJsClient(env.url, env.publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return cachedClient;
}
