import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Server-only admin client. The service role key bypasses RLS, so this file
// is guarded by `server-only`: importing it from a client component fails the build.
let client: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}
