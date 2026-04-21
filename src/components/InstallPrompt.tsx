import React, { useState } from 'react';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import styles from './InstallPrompt.module.css';

export function InstallPrompt() {
  const { canInstall, isInstalling, triggerInstall } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(false);

  if (!canInstall || dismissed) return null;

  return (
    <div className={styles.banner} role="banner" aria-label="Install app">
      <div className={styles.inner}>
        <span className={styles.icon}>📲</span>
        <div className={styles.text}>
          <strong>Install ArthaDesk</strong>
          <span>Add to home screen for faster access</span>
        </div>
        <div className={styles.actions}>
          <button
            className={styles.installBtn}
            onClick={triggerInstall}
            disabled={isInstalling}
          >
            {isInstalling ? 'Installing…' : 'Install'}
          </button>
          <button
            className={styles.dismissBtn}
            onClick={() => setDismissed(true)}
            aria-label="Dismiss install prompt"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
