import { apiRequest } from './client';
import { generateIdempotencyKey } from '@/utils/retry';
import { validateTableId, assertMarkBilledRequest } from '@/utils/validators';
import { logger } from '@/utils/logger';
import type {
  ActiveOrdersResponse,
  TableOrdersResponse,
  MarkBilledRequest,
  MarkBilledResponse,
  ApiResponse,
} from '@/types';

// ─── In-flight guard: prevent duplicate mark-billed calls ────────────────────
const pendingBillRequests = new Set<string>();

/**
 * FIX: withRetry on apiRequest does nothing because apiRequest never throws —
 * it catches all errors and returns ApiResponse. So we retry manually by checking
 * result.success and throwing if it failed (retryable).
 */
async function retryableRequest<T>(
  fn: () => Promise<ApiResponse<T>>,
  maxAttempts = 3,
  baseDelayMs = 600
): Promise<ApiResponse<T>> {
  let lastResult: ApiResponse<T> = { data: null, error: 'Not started', success: false };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    lastResult = await fn();

    if (lastResult.success) return lastResult;

    // Don't retry on 4xx client errors — only on network / 5xx
    const is4xx =
      lastResult.error?.includes('401') ||
      lastResult.error?.includes('403') ||
      lastResult.error?.includes('404') ||
      lastResult.error?.includes('409') ||
      lastResult.error?.includes('400');

    if (is4xx || attempt === maxAttempts) break;

    const delay = Math.min(baseDelayMs * Math.pow(2, attempt - 1) + Math.random() * 200, 8000);
    logger.warn('Retrying API request', { attempt, delay: Math.round(delay), error: lastResult.error });
    await new Promise((r) => setTimeout(r, delay));
  }

  return lastResult;
}

// ─── GET /orders-active ───────────────────────────────────────────────────────
// Edge Function name: orders-active  → URL: {BASE_URL}/orders-active
export async function fetchActiveOrders(
  signal?: AbortSignal
): Promise<ApiResponse<ActiveOrdersResponse>> {
  return retryableRequest(
    () => apiRequest<ActiveOrdersResponse>('/orders-active', { signal }),
    3,
    600
  );
}

// ─── GET /orders-by-table?table_id=xxx ───────────────────────────────────────
// Edge Function name: orders-by-table  → URL: {BASE_URL}/orders-by-table?table_id=T1
export async function fetchTableOrders(
  tableId: string,
  signal?: AbortSignal
): Promise<ApiResponse<TableOrdersResponse>> {
  const validation = validateTableId(tableId);
  if (!validation.valid) {
    logger.error('Invalid table_id', { errors: validation.errors });
    return { data: null, error: validation.errors.join('; '), success: false };
  }

  const encodedTableId = encodeURIComponent(tableId);

  return retryableRequest(
    () => apiRequest<TableOrdersResponse>(
      `/orders-by-table?table_id=${encodedTableId}`,
      { signal }
    ),
    3,
    400
  );
}

// ─── POST /orders-mark-billed ─────────────────────────────────────────────────
export async function markOrdersBilled(
  orderIds: string[],
  idempotencyKey?: string
): Promise<ApiResponse<MarkBilledResponse>> {
  const key = idempotencyKey ?? generateIdempotencyKey('bill');

  if (pendingBillRequests.has(key)) {
    logger.warn('Duplicate mark-billed call blocked', { idempotencyKey: key });
    return {
      data: null,
      error: 'A billing request with this key is already in progress',
      success: false,
    };
  }

  const request: MarkBilledRequest = {
    order_ids: orderIds,
    idempotency_key: key,
  };

  try {
    assertMarkBilledRequest(request);
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Validation failed',
      success: false,
    };
  }

  pendingBillRequests.add(key);
  logger.info('Marking orders as billed', { count: orderIds.length, idempotencyKey: key });

  try {
    // Do NOT retry 409 (already billed) — only retry network/5xx errors
    const result = await retryableRequest(
      () => apiRequest<MarkBilledResponse>('/orders-mark-billed', {
        method: 'POST',
        body: request,
        idempotencyKey: key,
      }),
      3,
      800
    );

    if (result.success) {
      logger.info('Orders marked billed successfully', {
        count: result.data?.billed_count,
        idempotencyKey: key,
      });
    }

    return result;
  } finally {
    pendingBillRequests.delete(key);
  }
}
