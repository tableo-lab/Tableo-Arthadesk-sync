import { useState, useCallback, useRef } from 'react';
import { fetchTableOrders, markOrdersBilled } from '@/api/ordersApi';
import { buildBillDraft, applyItemEdits } from '@/utils/billing';
import { logBillingEvent } from '@/services/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { logger } from '@/utils/logger';
import type { BillDraft, LoadingState, AppError } from '@/types';

interface UseBillingState {
  draft: BillDraft | null;
  loadState: LoadingState;
  submitState: LoadingState;
  error: AppError | null;
  isBilled: boolean;
}

export function useBilling() {
  const { user } = useAuth();

  const [state, setState] = useState<UseBillingState>({
    draft: null,
    loadState: 'idle',
    submitState: 'idle',
    error: null,
    isBilled: false,
  });

  // FIX: use a ref for draft so submitBill always reads the latest value
  // without needing [state] in its dependency array (which would cause
  // a new function reference on every state update).
  const draftRef = useRef<BillDraft | null>(null);

  const loadTable = useCallback(async (tableId: string) => {
    setState((prev) => ({
      ...prev,
      loadState: 'loading',
      error: null,
      isBilled: false,
      draft: null,
    }));
    draftRef.current = null;

    const result = await fetchTableOrders(tableId);

    if (!result.success || !result.data) {
      setState((prev) => ({
        ...prev,
        loadState: 'error',
        error: {
          code: 'LOAD_FAILED',
          message: result.error ?? 'Failed to load table orders',
          retryable: true,
          timestamp: new Date().toISOString(),
        },
      }));
      return;
    }

    if (result.data.orders.length === 0) {
      setState((prev) => ({
        ...prev,
        loadState: 'error',
        error: {
          code: 'NO_ORDERS',
          message: `No unbilled orders found for table "${tableId}"`,
          retryable: false,
          timestamp: new Date().toISOString(),
        },
      }));
      return;
    }

    const draft = buildBillDraft(result.data);
    draftRef.current = draft;
    setState((prev) => ({ ...prev, draft, loadState: 'success', error: null }));
  }, []);

  const editItem = useCallback((itemId: string, qty: number, price?: number) => {
    setState((prev) => {
      if (!prev.draft) return prev;
      const updated = applyItemEdits(prev.draft, itemId, qty, price);
      draftRef.current = updated;
      return { ...prev, draft: updated };
    });
  }, []);

  // FIX: reads from draftRef so it never has a stale closure on draft
  const submitBill = useCallback(async (): Promise<boolean> => {
    const draft = draftRef.current;
    if (!draft) {
      logger.error('submitBill called with no draft');
      return false;
    }

    setState((prev) => ({ ...prev, submitState: 'loading', error: null }));

    logger.info('Submitting bill', {
      tableId:        draft.table_id,
      orderCount:     draft.order_ids.length,
      grandTotal:     draft.grand_total,
      idempotencyKey: draft.idempotency_key,
    });

    const result = await markOrdersBilled(draft.order_ids, draft.idempotency_key);

    if (!result.success) {
      setState((prev) => ({
        ...prev,
        submitState: 'error',
        error: {
          code: 'BILL_FAILED',
          message: result.error ?? 'Failed to submit bill',
          retryable: (result.error ?? '').toLowerCase().includes('network'),
          timestamp: new Date().toISOString(),
        },
      }));
      return false;
    }

    // FIX #3: pass user.id for RLS-compliant billing log insert
    if (user?.id) {
      await logBillingEvent(
        draft.table_id,
        draft.order_ids,
        draft.grand_total,
        draft.idempotency_key,
        user.id
      );
    }

    setState((prev) => ({ ...prev, submitState: 'success', isBilled: true }));
    logger.info('Bill submitted', { tableId: draft.table_id, total: draft.grand_total });
    return true;
  }, [user]);

  const reset = useCallback(() => {
    draftRef.current = null;
    setState({
      draft: null,
      loadState: 'idle',
      submitState: 'idle',
      error: null,
      isBilled: false,
    });
  }, []);

  return { ...state, loadTable, editItem, submitBill, reset };
}
