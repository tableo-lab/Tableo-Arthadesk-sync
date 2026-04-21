/**
 * Edge Function: GET /orders/active
 *
 * Returns all active (unbilled) orders from TABLEO, grouped by table_id.
 * Called by ArthaDesk dashboard to display active tables.
 *
 * Security: API key required (x-api-key header)
 * Performance: Results can be cached for up to 15s (Cache-Control)
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { handleCors, jsonResponse, errorResponse } from '../_shared/cors.ts';
import { verifyApiKey } from '../_shared/auth.ts';
import { getTableoClient } from '../_shared/db.ts';
import type { DbOrder, TableGroup } from '../_shared/types.ts';

serve(async (req: Request) => {
  // ── CORS preflight ────────────────────────────────────────────────────────
  const corsResp = handleCors(req);
  if (corsResp) return corsResp;

  // ── Auth ──────────────────────────────────────────────────────────────────
  const authError = verifyApiKey(req);
  if (authError) return authError;

  // ── Method guard ──────────────────────────────────────────────────────────
  if (req.method !== 'GET') {
    return errorResponse('Method not allowed', 405);
  }

  try {
    const supabase = getTableoClient();

    // Fetch all active and unbilled orders
    const { data: orders, error: dbError } = await supabase
      .from('orders')
      .select('id, table_id, items, status, created_at')
      .in('status', ['active'])
      .order('created_at', { ascending: true });

    if (dbError) {
      console.error('[orders-active] DB error:', dbError.message);
      return errorResponse('Database error', 500);
    }

    const rows = (orders ?? []) as DbOrder[];

    // ── Group by table_id ─────────────────────────────────────────────────
    const tableMap = new Map<string, TableGroup>();

    for (const order of rows) {
      const existing = tableMap.get(order.table_id);

      const orderTotal = order.items.reduce(
        (sum, item) => sum + item.qty * item.price,
        0
      );
      const orderItems = order.items.reduce((sum, item) => sum + item.qty, 0);

      if (existing) {
        existing.orders.push(order);
        existing.total_items  += orderItems;
        existing.total_amount += orderTotal;
        // Keep most recent timestamp
        if (order.created_at > existing.last_updated) {
          existing.last_updated = order.created_at;
        }
      } else {
        tableMap.set(order.table_id, {
          table_id:     order.table_id,
          orders:       [order],
          total_items:  orderItems,
          total_amount: Math.round(orderTotal * 100) / 100,
          last_updated: order.created_at,
        });
      }
    }

    // Round totals
    const tables: TableGroup[] = Array.from(tableMap.values()).map((t) => ({
      ...t,
      total_amount: Math.round(t.total_amount * 100) / 100,
    }));

    console.info(`[orders-active] Returning ${tables.length} active tables`);

    return jsonResponse(
      {
        tables,
        total_tables: tables.length,
        fetched_at:   new Date().toISOString(),
        success:      true,
      },
      200,
      // Allow short-lived caching at CDN/edge level
      { 'Cache-Control': 'private, max-age=15' }
    );
  } catch (err) {
    console.error('[orders-active] Unexpected error:', err);
    return errorResponse('Internal server error', 500);
  }
});
