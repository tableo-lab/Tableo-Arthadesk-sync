import React from 'react';
import styles from './ErrorState.module.css';
import type { AppError } from '@/types';

interface ErrorStateProps {
  error: AppError | string;
  onRetry?: () => void;
  compact?: boolean;
}

export function ErrorState({ error, onRetry, compact = false }: ErrorStateProps) {
  const message = typeof error === 'string' ? error : error.message;
  const retryable = typeof error === 'string' ? true : error.retryable;

  return (
    <div className={`${styles.container} ${compact ? styles.compact : ''}`} role="alert">
      <span className={styles.icon} aria-hidden="true">⚠</span>
      <div className={styles.content}>
        <p className={styles.message}>{message}</p>
        {retryable && onRetry && (
          <button className={styles.retryBtn} onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
