import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only database client. It uses the secret (service_role) key, which
 * bypasses row-level security, so it must never be imported by client code.
 * Only API routes and server components import this module.
 */
export interface DbConfig {
  url: string;
  secretKey: string;
}

export function readDbConfig(env: Record<string, string | undefined>): DbConfig | null {
  const url = env.SUPABASE_URL?.trim();
  // New Supabase projects call it the secret key; older ones the service_role key.
  const secretKey = (env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY)?.trim();
  if (!url || !secretKey) return null;
  return { url, secretKey };
}

let cached: SupabaseClient | null | undefined;

/** One client per server instance; null when the database isn't configured. */
export function getDb(): SupabaseClient | null {
  if (cached !== undefined) return cached;
  const config = readDbConfig(process.env);
  cached = config
    ? createClient(config.url, config.secretKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
  return cached;
}
