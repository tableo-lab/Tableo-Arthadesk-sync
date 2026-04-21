import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useBilling } from '@/hooks/useBilling';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { ErrorState } from '@/components/ErrorState';
import { formatCurrency } from '@/utils/billing';
import type { BillLineItem } from '@/types';
import styles from './BillingPage.module.css';

export function BillingPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const preselectedTable = searchParams.get('table') ?? '';

  const [tableInput, setTableInput] = useState(preselectedTable);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    draft, loadState, submitState,
    error, isBilled,
    loadTable, editItem, submitBill, reset,
  } = useBilling();

  useEffect(() => {
    if (preselectedTable) loadTable(preselectedTable);
  }, [preselectedTable, loadTable]);

  const handleLoadTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (tableInput.trim()) loadTable(tableInput.trim());
  };

  const handleConfirmBill = async () => {
    setShowConfirm(false);
    const ok = await submitBill();
    if (ok) setTimeout(() => { reset(); navigate('/'); }, 2500);
  };

  // ── Success ────────────────────────────────────────────────────────────────
  if (isBilled && draft) {
    return (
      <div className={styles.successPage}>
        <div className={styles.successCard}>
          <div className={styles.successIcon}>✓</div>
          <h2 className={styles.successTitle}>Bill Generated!</h2>
          <p className={styles.successTable}>Table {draft.table_id}</p>
          <div className={styles.successAmount}>{formatCurrency(draft.grand_total)}</div>
          <p className={styles.successNote}>Orders marked as billed in TABLEO</p>
          <button className={styles.btnPrimary} onClick={() => { reset(); navigate('/'); }}>
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>

      {/* Header */}
      <div className={styles.pageHeader}>
        <div>
          <button className={styles.backBtn} onClick={() => navigate('/')}>← Dashboard</button>
          <h1 className={styles.title}>Generate Bill</h1>
        </div>
      </div>

      {/* Table selector */}
      <div className={styles.selectorCard}>
        <form className={styles.selectorForm} onSubmit={handleLoadTable}>
          <label className={styles.inputLabel} htmlFor="tableId">Table ID</label>
          <div className={styles.inputRow}>
            <input
              id="tableId"
              className={styles.tableInput}
              type="text"
              value={tableInput}
              onChange={(e) => setTableInput(e.target.value)}
              placeholder="e.g. T1, Table-5, A2"
              disabled={loadState === 'loading'}
              autoComplete="off"
            />
            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={!tableInput.trim() || loadState === 'loading'}
            >
              {loadState === 'loading'
                ? <span className={styles.btnLoader}><LoadingSpinner size="sm" label="" /> Loading…</span>
                : 'Load Orders'}
            </button>
          </div>
        </form>
      </div>

      {/* Errors */}
      {loadState === 'error' && error && (
        <ErrorState error={error} onRetry={() => loadTable(tableInput)} />
      )}
      {submitState === 'error' && error && (
        <ErrorState error={error} onRetry={() => setShowConfirm(true)} />
      )}

      {/* Bill draft */}
      {draft && loadState === 'success' && (
        <div className={styles.billLayout}>

          {/* Items list */}
          <div className={styles.itemsCard}>
            <div className={styles.itemsHeader}>
              <h2 className={styles.sectionTitle}>
                Items — <span className={styles.tableHighlight}>{draft.table_id}</span>
              </h2>
              <span className={styles.orderCount}>
                {draft.order_ids.length} order{draft.order_ids.length !== 1 ? 's' : ''}
              </span>
            </div>

            <div className={styles.itemsTable}>
              <div className={styles.itemsTableHead}>
                <span>Item</span>
                <span>Unit Price</span>
                <span>Qty</span>
                <span>Total</span>
              </div>

              {draft.items.map((item) => (
                <BillItemRow
                  key={item.item_id}
                  item={item}
                  onEdit={(qty, price) => editItem(item.item_id, qty, price)}
                />
              ))}
            </div>
          </div>

          {/* Summary */}
          <div className={styles.summaryCard}>
            <h2 className={styles.sectionTitle}>Bill Summary</h2>

            <div className={styles.summaryRows}>
              <div className={styles.summaryRow}>
                <span>Subtotal</span>
                <span>{formatCurrency(draft.subtotal)}</span>
              </div>
              <div className={styles.summaryRow}>
                <span>GST ({(draft.gst_rate * 100).toFixed(0)}%)</span>
                <span>{formatCurrency(draft.gst_amount)}</span>
              </div>
              <div className={`${styles.summaryRow} ${styles.grandTotal}`}>
                <span>Grand Total</span>
                <span>{formatCurrency(draft.grand_total)}</span>
              </div>
            </div>

            <div className={styles.idempotencyNote}>
              <span>Bill key: </span>
              <code>{draft.idempotency_key.slice(0, 22)}…</code>
            </div>

            <button
              className={`${styles.btnPrimary} ${styles.billBtn}`}
              onClick={() => setShowConfirm(true)}
              disabled={submitState === 'loading'}
            >
              {submitState === 'loading'
                ? <span className={styles.btnLoader}><LoadingSpinner size="sm" label="" /> Processing…</span>
                : `Generate Bill — ${formatCurrency(draft.grand_total)}`}
            </button>

            <button className={styles.btnSecondary} onClick={reset}>Clear</button>
          </div>
        </div>
      )}

      {/* Confirm dialog */}
      {showConfirm && draft && (
        <div className={styles.overlay} onClick={() => setShowConfirm(false)}>
          <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
            <h3 className={styles.dialogTitle}>Confirm Bill</h3>
            <p className={styles.dialogBody}>
              This will mark{' '}
              <strong>{draft.order_ids.length} order{draft.order_ids.length !== 1 ? 's' : ''}</strong>{' '}
              for table <strong>{draft.table_id}</strong> as billed in TABLEO.
            </p>
            <div className={styles.dialogAmount}>{formatCurrency(draft.grand_total)}</div>
            <p className={styles.dialogWarning}>⚠ This action cannot be undone.</p>
            <div className={styles.dialogActions}>
              <button className={styles.btnSecondary} onClick={() => setShowConfirm(false)}>
                Cancel
              </button>
              <button className={styles.btnPrimary} onClick={handleConfirmBill}>
                Yes, Generate Bill
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── BillItemRow — FIX #5: sync local state when item prop changes ─────────────
interface BillItemRowProps {
  item: BillLineItem;
  onEdit: (qty: number, price: number) => void;
}

function BillItemRow({ item, onEdit }: BillItemRowProps) {
  const effectiveQty   = item.edited_qty   ?? item.qty;
  const effectivePrice = item.edited_price ?? item.unit_price;
  const total    = effectiveQty * effectivePrice;
  const isEdited = item.edited_qty !== undefined || item.edited_price !== undefined;

  const [editing, setEditing] = useState(false);
  const [editQty,   setEditQty]   = useState(effectiveQty);
  const [editPrice, setEditPrice] = useState(effectivePrice);

  // FIX #5: when the parent updates `item` (after a save), sync edit fields
  useEffect(() => {
    if (!editing) {
      setEditQty(item.edited_qty   ?? item.qty);
      setEditPrice(item.edited_price ?? item.unit_price);
    }
  }, [item.edited_qty, item.edited_price, item.qty, item.unit_price, editing]);

  const handleSave = () => {
    if (editQty > 0 && editPrice >= 0) {
      onEdit(editQty, editPrice);
      setEditing(false);
    }
  };

  const handleCancel = () => {
    // Revert to current effective values on cancel
    setEditQty(effectiveQty);
    setEditPrice(effectivePrice);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className={`${styles.itemRow} ${styles.itemRowEditing}`}>
        <span className={styles.itemName}>{item.name}</span>
        <input
          className={styles.editInput}
          type="number"
          min="0.01"
          step="0.01"
          value={editPrice}
          onChange={(e) => setEditPrice(parseFloat(e.target.value) || 0)}
          aria-label="Unit price"
        />
        <input
          className={styles.editInput}
          type="number"
          min="1"
          step="1"
          value={editQty}
          onChange={(e) => setEditQty(parseInt(e.target.value, 10) || 1)}
          aria-label="Quantity"
        />
        <div className={styles.editActions}>
          <button className={styles.saveBtn}   onClick={handleSave}>✓</button>
          <button className={styles.cancelBtn} onClick={handleCancel}>✕</button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.itemRow} ${isEdited ? styles.itemRowEdited : ''}`}>
      <span className={styles.itemName}>
        {item.name}
        {isEdited && <span className={styles.editedTag}>edited</span>}
      </span>
      <span className={styles.itemPrice}>{formatCurrency(effectivePrice)}</span>
      <span className={styles.itemQty}>{effectiveQty}</span>
      <div className={styles.itemTotalGroup}>
        <span className={styles.itemTotal}>{formatCurrency(total)}</span>
        <button
          className={styles.editBtn}
          onClick={() => setEditing(true)}
          aria-label={`Edit ${item.name}`}
        >✎</button>
      </div>
    </div>
  );
}
