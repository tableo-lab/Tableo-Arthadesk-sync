import React from 'react';
import { useNavigate } from 'react-router-dom';
import { formatCurrency, formatTime } from '@/utils/billing';
import type { TableOrders } from '@/types';
import styles from './TableCard.module.css';

interface TableCardProps {
  table: TableOrders;
  animationDelay?: number;
}

export function TableCard({ table, animationDelay = 0 }: TableCardProps) {
  const navigate = useNavigate();

  const handleBill = () => {
    navigate(`/billing?table=${encodeURIComponent(table.table_id)}`);
  };

  return (
    <article
      className={styles.card}
      style={{ animationDelay: `${animationDelay}ms` }}
      onClick={handleBill}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleBill()}
      aria-label={`Table ${table.table_id} — ${formatCurrency(table.total_amount)}`}
    >
      <div className={styles.header}>
        <div className={styles.tableLabel}>
          <span className={styles.tableIcon}>⬡</span>
          <span className={styles.tableId}>{table.table_id}</span>
        </div>
        <span className={styles.badge}>Active</span>
      </div>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.statValue}>{table.total_items}</span>
          <span className={styles.statLabel}>Items</span>
        </div>
        <div className={styles.divider} />
        <div className={styles.stat}>
          <span className={styles.statValue}>{table.orders.length}</span>
          <span className={styles.statLabel}>Orders</span>
        </div>
        <div className={styles.divider} />
        <div className={styles.stat}>
          <span className={`${styles.statValue} ${styles.amount}`}>
            {formatCurrency(table.total_amount)}
          </span>
          <span className={styles.statLabel}>Total</span>
        </div>
      </div>

      <div className={styles.footer}>
        <span className={styles.time}>
          Updated {formatTime(table.last_updated)}
        </span>
        <button className={styles.billBtn} onClick={handleBill} tabIndex={-1}>
          Bill Now →
        </button>
      </div>
    </article>
  );
}
