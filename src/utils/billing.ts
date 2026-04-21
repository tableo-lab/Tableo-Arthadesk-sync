import type { Order, BillLineItem, BillDraft, TableOrdersResponse } from '@/types';
import { generateIdempotencyKey } from './retry';

export const GST_RATE = 0.05; // 5% GST — adjust per category

/**
 * Flatten orders from a table into consolidated bill line items.
 * Merges duplicate items by item_id.
 */
export function flattenOrdersToBillItems(orders: Order[]): BillLineItem[] {
  const itemMap = new Map<string, BillLineItem>();

  for (const order of orders) {
    for (const item of order.items) {
      const existing = itemMap.get(item.item_id);
      if (existing) {
        existing.qty += item.qty;
        existing.total_price = existing.qty * existing.unit_price;
      } else {
        itemMap.set(item.item_id, {
          item_id: item.item_id,
          name: item.name,
          qty: item.qty,
          unit_price: item.price,
          total_price: item.qty * item.price,
        });
      }
    }
  }

  return Array.from(itemMap.values());
}

export function calculateBillTotals(
  items: BillLineItem[],
  gstRate = GST_RATE
) {
  const subtotal = items.reduce((sum, item) => {
    const qty = item.edited_qty ?? item.qty;
    const price = item.edited_price ?? item.unit_price;
    return sum + qty * price;
  }, 0);

  const gstAmount = Math.round(subtotal * gstRate * 100) / 100;
  const grandTotal = Math.round((subtotal + gstAmount) * 100) / 100;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    gst_rate: gstRate,
    gst_amount: gstAmount,
    grand_total: grandTotal,
  };
}

export function buildBillDraft(
  tableResponse: TableOrdersResponse
): BillDraft {
  const { table_id, orders, summary } = tableResponse;
  const items = flattenOrdersToBillItems(orders);
  const order_ids = orders.map((o) => o.id);

  return {
    table_id,
    order_ids,
    items,
    subtotal: summary.subtotal,
    gst_rate: summary.gst_rate,
    gst_amount: summary.gst_amount,
    grand_total: summary.grand_total,
    idempotency_key: generateIdempotencyKey(`bill_${table_id}`),
    created_at: new Date().toISOString(),
  };
}

/** Apply cashier edits to a draft */
export function applyItemEdits(
  draft: BillDraft,
  itemId: string,
  editedQty: number,
  editedPrice?: number
): BillDraft {
  const updatedItems = draft.items.map((item) =>
    item.item_id === itemId
      ? { ...item, edited_qty: editedQty, edited_price: editedPrice ?? item.unit_price }
      : item
  );

  const totals = calculateBillTotals(updatedItems, draft.gst_rate);

  return {
    ...draft,
    items: updatedItems,
    ...totals,
  };
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatTime(isoString: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(isoString));
}
