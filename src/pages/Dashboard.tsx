import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useOrders } from '@/hooks/useOrders';
import { TableCard } from '@/components/TableCard';
import { SkeletonCard } from '@/components/LoadingSpinner';
import { ErrorState } from '@/components/ErrorState';
import { formatCurrency } from '@/utils/billing';
import styles from './Dashboard.module.css';

export function Dashboard() {
  const { profile, apiReady } = useAuth();
  const { tables, state, error, lastFetched, refresh, isStale } = useOrders();
  const navigate = useNavigate();

  const totalAmount = tables.reduce((s, t) => s + t.total_amount, 0);
  const totalItems  = tables.reduce((s, t) => s + t.total_items, 0);

  const now     = new Date();
  const hour    = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // Waiting for API config to load from restaurant profile
  const isConnecting = !apiReady || state === 'idle';
  const isLoading    = state === 'loading';
  const showSkeleton = (isConnecting || isLoading) && tables.length === 0;

  return (
    <div className={styles.page}>

      {/* ── Welcome ───────────────────────────────────────────────────── */}
      <div className={styles.welcomeRow}>
        <div>
          <h1 className={styles.greeting}>
            {greeting},{' '}
            <span className={styles.restaurantHL}>
              {profile?.restaurant_name ?? 'Restaurant'}
            </span>{' '}
            👋
          </h1>
          <p className={styles.dateStr}>
            {now.toLocaleDateString('en-IN', {
              weekday: 'long', day: 'numeric', month: 'long',
            })}
            {lastFetched && (
              <span className={styles.syncTime}>
                {' '}· Synced{' '}
                {lastFetched.toLocaleTimeString('en-IN', {
                  hour: '2-digit', minute: '2-digit', hour12: true,
                })}
              </span>
            )}
          </p>
        </div>

        <button
          className={`${styles.refreshBtn} ${isLoading ? styles.spinning : ''}`}
          onClick={refresh}
          disabled={isLoading || !apiReady}
          aria-label="Refresh orders"
          title="Refresh orders"
        >
          ↻
        </button>
      </div>

      {/* ── Quick Action Buttons ────────────────────────────────────────── */}
      <div className={styles.actionRow}>
        <button
          className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
          onClick={() => navigate('/billing')}
        >
          <span className={styles.actionIcon}>🧾</span>
          <span className={styles.actionLabel}>New Bill</span>
          <span className={styles.actionDesc}>Select table &amp; generate</span>
        </button>

        <button
          className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
          onClick={refresh}
          disabled={isLoading || !apiReady}
        >
          <span className={styles.actionIcon}>🔄</span>
          <span className={styles.actionLabel}>Sync Orders</span>
          <span className={styles.actionDesc}>
            {isConnecting ? 'Connecting…' : 'Fetch from TABLEO'}
          </span>
        </button>

        <button
          className={`${styles.actionBtn} ${styles.actionBtnTertiary}`}
          onClick={() => navigate('/billing')}
        >
          <span className={styles.actionIcon}>📊</span>
          <span className={styles.actionLabel}>Quick Bill</span>
          <span className={styles.actionDesc}>Enter table ID directly</span>
        </button>
      </div>

      {/* ── Stats strip ─────────────────────────────────────────────────── */}
      {state === 'success' && tables.length > 0 && (
        <div className={styles.statsRow}>
          <div className={styles.statBox}>
            <span className={styles.statNum}>{tables.length}</span>
            <span className={styles.statLbl}>Active Tables</span>
          </div>
          <div className={styles.statDivider} />
          <div className={styles.statBox}>
            <span className={styles.statNum}>{totalItems}</span>
            <span className={styles.statLbl}>Total Items</span>
          </div>
          <div className={styles.statDivider} />
          <div className={styles.statBox}>
            <span className={`${styles.statNum} ${styles.statNumOrange}`}>
              {formatCurrency(totalAmount)}
            </span>
            <span className={styles.statLbl}>Pending Revenue</span>
          </div>
          {isStale && (
            <>
              <div className={styles.statDivider} />
              <div className={styles.statBox}>
                <span className={styles.staleTag}>⚠ Stale data</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Section heading ─────────────────────────────────────────────── */}
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>Active Tables</h2>
        {state === 'success' && tables.length > 0 && (
          <span className={styles.tableBadge}>{tables.length} open</span>
        )}
        {isConnecting && (
          <span className={styles.connectingBadge}>⏳ Connecting…</span>
        )}
      </div>

      {/* ── Error ───────────────────────────────────────────────────────── */}
      {state === 'error' && error && (
        <ErrorState error={error} onRetry={refresh} />
      )}

      {/* ── Loading / Connecting skeleton ───────────────────────────────── */}
      {showSkeleton && (
        <div className={styles.grid}>
          {[1, 2, 3, 4, 5, 6].map((i) => <SkeletonCard key={i} />)}
        </div>
      )}

      {/* ── Empty ───────────────────────────────────────────────────────── */}
      {state === 'success' && tables.length === 0 && (
        <div className={styles.empty}>
          <span className={styles.emptyIcon}>🍽️</span>
          <h3 className={styles.emptyTitle}>All Clear!</h3>
          <p className={styles.emptyText}>
            No active tables right now. New orders will appear automatically.
          </p>
          <button className={styles.emptyRefreshBtn} onClick={refresh}>
            Check for new orders
          </button>
        </div>
      )}

      {/* ── Table Grid ──────────────────────────────────────────────────── */}
      {tables.length > 0 && (
        <div className={styles.grid}>
          {tables.map((table, i) => (
            <TableCard
              key={table.table_id}
              table={table}
              animationDelay={i * 60}
            />
          ))}
        </div>
      )}
    </div>
  );
}
