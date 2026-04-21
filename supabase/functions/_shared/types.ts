export type OrderStatus = 'active' | 'completed' | 'billed';

export interface OrderItem {
  item_id: string;
  name: string;
  qty: number;
  price: number;
}

export interface DbOrder {
  id: string;
  table_id: string;
  items: OrderItem[];
  status: OrderStatus;
  created_at: string;
  billed_at: string | null;
  idempotency_key: string | null;
}

export interface TableGroup {
  table_id: string;
  orders: DbOrder[];
  total_items: number;
  total_amount: number;
  last_updated: string;
}

export interface MarkBilledPayload {
  order_ids: string[];
  idempotency_key: string;
}

// ─── Validation ───────────────────────────────────────────────────────────────

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUUID(s: string): boolean {
  return UUID_REGEX.test(s);
}

export function validateMarkBilledPayload(body: unknown): {
  valid: boolean;
  errors: string[];
  data?: MarkBilledPayload;
} {
  const errors: string[] = [];

  if (!body || typeof body !== 'object') {
    return { valid: false, errors: ['Body must be a JSON object'] };
  }

  const b = body as Record<string, unknown>;

  if (!Array.isArray(b.order_ids)) {
    errors.push('order_ids must be an array');
  } else {
    if (b.order_ids.length === 0)   errors.push('order_ids cannot be empty');
    if (b.order_ids.length > 100)   errors.push('Cannot bill more than 100 orders at once');
    const invalid = b.order_ids.filter((id) => typeof id !== 'string' || !isValidUUID(id as string));
    if (invalid.length > 0) errors.push(`Invalid UUIDs in order_ids: ${invalid.slice(0, 3).join(', ')}`);
  }

  if (typeof b.idempotency_key !== 'string' || b.idempotency_key.length < 10) {
    errors.push('idempotency_key must be a string with at least 10 characters');
  }

  if (errors.length > 0) return { valid: false, errors };

  return {
    valid: true,
    errors: [],
    data: {
      order_ids:       b.order_ids as string[],
      idempotency_key: b.idempotency_key as string,
    },
  };
}
