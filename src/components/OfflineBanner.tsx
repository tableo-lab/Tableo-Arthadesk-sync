import React, { useState, useEffect } from 'react';
import styles from './OfflineBanner.module.css';

export function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showBack, setShowBack] = useState(false);

  useEffect(() => {
    const handleOffline = () => { setIsOffline(true); setShowBack(false); };
    const handleOnline  = () => {
      setIsOffline(false);
      setShowBack(true);
      setTimeout(() => setShowBack(false), 3000);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online',  handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online',  handleOnline);
    };
  }, []);

  if (!isOffline && !showBack) return null;

  return (
    <div
      className={`${styles.banner} ${isOffline ? styles.offline : styles.online}`}
      role="alert"
    >
      <span>{isOffline ? '⚠️ No internet connection — changes will sync when back online' : '✓ Back online'}</span>
    </div>
  );
}
