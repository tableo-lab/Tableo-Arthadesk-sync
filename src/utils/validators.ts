import type { MarkBilledRequest, BillLineItem } from '@/types';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateMarkBilledRequest(
  req: unknown
): ValidationResult {
  const errors: string[] = [];

  if (!req || typeof req !== 'object') {
    return { valid: false, errors: ['Request must be an object'] };
  }

  const r = req as Record<string, unknown>;

  if (!Array.isArray(r.order_ids)) {
    errors.push('order_ids must be an array');
  } else {
    if (r.order_ids.length === 0) {
      errors.push('order_ids cannot be empty');
    }
    if (r.order_ids.length > 100) {
      errors.push('Cannot bill more than 100 orders at once');
    }
    const invalidIds = (r.order_ids as unknown[]).filter(
      (id) => typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id as string)
    );
    if (invalidIds.length > 0) {
      errors.push(`Invalid UUID format in order_ids: ${invalidIds.slice(0, 3).join(', ')}`);
    }
  }

  if (typeof r.idempotency_key !== 'string' || r.idempotency_key.length < 10) {
    errors.push('idempotency_key must be a string of at least 10 characters');
  }

  return { valid: errors.length === 0, errors };
}

export function validateTableId(tableId: unknown): ValidationResult {
  const errors: string[] = [];
  if (typeof tableId !== 'string' || tableId.trim().length === 0) {
    errors.push('table_id must be a non-empty string');
  }
  if (typeof tableId === 'string' && tableId.length > 50) {
    errors.push('table_id cannot exceed 50 characters');
  }
  return { valid: errors.length === 0, errors };
}

export function validateBillItems(items: BillLineItem[]): ValidationResult {
  const errors: string[] = [];

  if (!Array.isArray(items) || items.length === 0) {
    return { valid: false, errors: ['Bill must have at least one item'] };
  }

  items.forEach((item, i) => {
    const qty = item.edited_qty ?? item.qty;
    const price = item.edited_price ?? item.unit_price;

    if (qty <= 0) errors.push(`Item ${i + 1} (${item.name}): quantity must be > 0`);
    if (price < 0) errors.push(`Item ${i + 1} (${item.name}): price cannot be negative`);
  });

  return { valid: errors.length === 0, errors };
}

export function sanitizeTableId(tableId: string): string {
  return tableId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
}

export function isValidUUID(str: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

/** Assert request shape for mark-billed (throws if invalid) */
export function assertMarkBilledRequest(req: unknown): asserts req is MarkBilledRequest {
  const result = validateMarkBilledRequest(req);
  if (!result.valid) {
    throw new Error(`Invalid request: ${result.errors.join('; ')}`);
  }
}
