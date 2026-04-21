import React from 'react';
import styles from './LoadingSpinner.module.css';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  fullPage?: boolean;
}

export function LoadingSpinner({
  size = 'md',
  label = 'Loading…',
  fullPage = false,
}: LoadingSpinnerProps) {
  const spinner = (
    <div className={`${styles.wrapper} ${fullPage ? styles.fullPage : ''}`} role="status">
      <div className={`${styles.spinner} ${styles[size]}`} aria-hidden="true" />
      {label && <span className={styles.label}>{label}</span>}
      <span className="sr-only">{label}</span>
    </div>
  );

  return spinner;
}

export function SkeletonCard() {
  return (
    <div className={styles.skeletonCard} aria-hidden="true">
      <div className={`${styles.skeletonLine} skeleton`} style={{ width: '40%', height: '20px' }} />
      <div className={styles.skeletonStats}>
        {[1, 2, 3].map((i) => (
          <div key={i} className={`skeleton`} style={{ height: '48px', borderRadius: '8px', flex: 1 }} />
        ))}
      </div>
      <div className={`${styles.skeletonLine} skeleton`} style={{ width: '60%', height: '14px' }} />
    </div>
  );
}
