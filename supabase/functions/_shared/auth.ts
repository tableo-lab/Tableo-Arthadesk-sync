import { errorResponse } from './cors.ts';

const SYNC_API_SECRET = Deno.env.get('SYNC_API_SECRET_KEY');

/**
 * Verify the incoming request carries a valid API key.
 *
 * The key is set as SYNC_API_SECRET_KEY in Supabase Edge Function secrets
 * and must match the VITE_TABLEO_SYNC_API_KEY set on the ArthaDesk frontend.
 *
 * Returns null if auth passes, or a 401/500 Response if it fails.
 */
export function verifyApiKey(req: Request): Response | null {
  if (!SYNC_API_SECRET) {
    console.error('[auth] SYNC_API_SECRET_KEY env var is not set');
    return errorResponse('Server misconfiguration', 500);
  }

  const key =
    req.headers.get('x-api-key') ??
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (!key || key !== SYNC_API_SECRET) {
    console.warn('[auth] Invalid or missing API key');
    return errorResponse('Unauthorized', 401);
  }

  return null;
}
