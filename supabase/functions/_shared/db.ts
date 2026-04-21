import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

/**
 * Returns a Supabase Admin client for TABLEO's own database.
 * Uses the SERVICE_ROLE key — NEVER expose this to the frontend.
 * This client bypasses RLS and is only safe inside Edge Functions.
 */
export function getTableoClient() {
  const url = Deno.env.get('TABLEO_SUPABASE_URL');
  const key = Deno.env.get('TABLEO_SUPABASE_SERVICE_ROLE_KEY');

  if (!url || !key) {
    throw new Error(
      'Missing TABLEO_SUPABASE_URL or TABLEO_SUPABASE_SERVICE_ROLE_KEY env vars'
    );
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { 'x-edge-function-client': 'tableo-sync/1.0.0' },
    },
  });
}
