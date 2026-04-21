import { createClient } from '@supabase/supabase-js';
import { logger } from '@/utils/logger';

const SUPABASE_URL     = import.meta.env.VITE_ARTHADESK_SUPABASE_URL     ?? '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_ARTHADESK_SUPABASE_ANON_KEY ?? '';

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn(
    '[Supabase] Missing env vars — set VITE_ARTHADESK_SUPABASE_URL and ' +
    'VITE_ARTHADESK_SUPABASE_ANON_KEY in .env.local'
  );
}

export const arthadeskSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  global: {
    headers: { 'x-client-info': 'arthadesk-sync/1.0.0' },
  },
});

// ─── Billing log ──────────────────────────────────────────────────────────────

/**
 * FIX #3: billing_log requires user_id (RLS). We pass it from the caller.
 */
export async function logBillingEvent(
  tableId: string,
  orderIds: string[],
  grandTotal: number,
  idempotencyKey: string,
  userId: string          // <-- added
) {
  const { error } = await arthadeskSupabase.from('billing_log').insert({
    table_id:        tableId,
    order_ids:       orderIds,
    grand_total:     grandTotal,
    idempotency_key: idempotencyKey,
    billed_at:       new Date().toISOString(),
    user_id:         userId,              // <-- required by RLS policy
  });

  if (error) {
    // Non-fatal — bill already marked in TABLEO; log and continue
    logger.error('Failed to log billing event', { error: error.message });
  }
}

// ─── Realtime subscription (optional) ────────────────────────────────────────

export function subscribeToOrderChanges(callback: (payload: unknown) => void) {
  const channel = arthadeskSupabase
    .channel('synced-orders-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'synced_orders' }, callback)
    .subscribe((status) => {
      logger.info('Realtime subscription status', { status });
    });

  return () => { arthadeskSupabase.removeChannel(channel); };
}
