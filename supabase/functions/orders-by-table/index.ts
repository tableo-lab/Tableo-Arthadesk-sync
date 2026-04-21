/**
 * Edge Function: GET /orders/:table_id
 *
 * Returns all unbilled items for a specific table, with bill summary
 * (subtotal, GST, grand total). Used by ArthaDesk Billing page.
 *
 * Security: API key required
 * Route: The table_id is passed as a path segment after the function name:
 *   /functions/v1/orders-by-table?table_id=T1
 *   OR via URL path: /functions/v1/orders-by-table/T1
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { handleCors, jsonResponse, errorResponse } from '../_shared/cors.ts';
import { verifyApiKey } from '../_shared/auth.ts';
import { getTableoClient } from '../_shared/db.ts';
import type { DbOrder } from '../_shared/types.ts';

const GST_RATE = 0.05; // 5% — adjust per your GST category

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

  // ── Extract table_id ──────────────────────────────────────────────────────
  const url     = new URL(req.url);
  const pathParts = url.pathname.split('/').filter(Boolean);
  // Support both /orders-by-table/T1 and ?table_id=T1
  const tableId =
    url.searchParams.get('table_id') ??
    pathParts[pathParts.length - 1] ??
    null;

  if (!tableId || tableId === 'orders-by-table') {
    return errorResponse('table_id is required', 400);
  }

  // Basic sanitisation — no shell injection risk with Supabase parameterised
  // queries, but reject clearly invalid values early
  if (tableId.length > 50 || !/^[\w\s-]+$/.test(tableId)) {
    return errorResponse('Invalid table_id format', 400);
  }

  try {
    const supabase = getTableoClient();

    // Fetch only active orders for this table (not already billed/completed)
    const { data: orders, error: dbError } = await supabase
      .from('orders')
      .select('id, table_id, items, status, created_at')
      .eq('table_id', tableId)
      .eq('status', 'active')
      .order('created_at', { ascending: true });

    if (dbError) {
      console.error('[orders-by-table] DB error:', dbError.message);
      return errorResponse('Database error', 500);
    }

    const rows = (orders ?? []) as DbOrder[];

    if (rows.length === 0) {
      return jsonResponse(
        {
          table_id: tableId,
          orders:   [],
          summary: {
            total_items: 0,
            total_qty:   0,
            subtotal:    0,
            gst_rate:    GST_RATE,
            gst_amount:  0,
            grand_total: 0,
          },
          success: true,
        },
        200
      );
    }

    // ── Aggregate summary ─────────────────────────────────────────────────
    let totalQty   = 0;
    let subtotal   = 0;
    let totalItems = 0;

    for (const order of rows) {
      for (const item of order.items) {
        totalQty   += item.qty;
        subtotal   += item.qty * item.price;
        totalItems += 1;
      }
    }

    subtotal         = Math.round(subtotal * 100) / 100;
    const gstAmount  = Math.round(subtotal * GST_RATE * 100) / 100;
    const grandTotal = Math.round((subtotal + gstAmount) * 100) / 100;

    console.info(
      `[orders-by-table] Table ${tableId}: ${rows.length} orders, ₹${grandTotal}`
    );

    return jsonResponse({
      table_id: tableId,
      orders:   rows,
      summary: {
        total_items: totalItems,
        total_qty:   totalQty,
        subtotal,
        gst_rate:    GST_RATE,
        gst_amount:  gstAmount,
        grand_total: grandTotal,
      },
      success: true,
    });
  } catch (err) {
    console.error('[orders-by-table] Unexpected error:', err);
    return errorResponse('Internal server error', 500);
  }
});
