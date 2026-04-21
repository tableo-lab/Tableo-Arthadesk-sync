import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import styles from './Layout.module.css';

export function Layout({ children }: { children: React.ReactNode }) {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    navigate('/login', { replace: true });
  };

  const isHome    = location.pathname === '/';
  const isBilling = location.pathname === '/billing';

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <button className={styles.brand} onClick={() => navigate('/')}>
            <span className={styles.brandIcon}>₳</span>
            <div className={styles.brandText}>
              <span className={styles.brandName}>ArthaDesk</span>
              {profile && (
                <span className={styles.restaurantName}>{profile.restaurant_name}</span>
              )}
            </div>
          </button>

          <div className={styles.spacer} />

          <div className={styles.syncPill}>
            <span className={styles.syncDot} />
            <span>Live</span>
          </div>

          {profile && (
            <div className={styles.restaurantBadge}>
              <span className={styles.restaurantCode}>{profile.restaurant_code}</span>
            </div>
          )}

          <button
            className={styles.signOutBtn}
            onClick={handleSignOut}
            disabled={signingOut}
            title="Sign out"
          >
            {signingOut ? '…' : '⎋ Sign Out'}
          </button>
        </div>

        {!isHome && (
          <div className={styles.breadcrumb}>
            <button onClick={() => navigate('/')} className={styles.breadcrumbBack}>
              ← Dashboard
            </button>
            {isBilling && <span className={styles.breadcrumbCurrent}>/ Billing</span>}
          </div>
        )}
      </header>

      <main className={styles.main}>
        <div className={styles.content} key={location.pathname}>
          {children}
        </div>
      </main>
    </div>
  );
}
