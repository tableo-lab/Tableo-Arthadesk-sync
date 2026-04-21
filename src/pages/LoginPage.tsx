import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import styles from './LoginPage.module.css';

export function LoginPage() {
  const { signIn, user, loading } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd]   = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]       = useState('');

  useEffect(() => {
    if (user) navigate('/', { replace: true });
  }, [user, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;

    setSubmitting(true);
    setError('');
    const err = await signIn(email.trim(), password);
    setSubmitting(false);

    if (err) {
      setError(
        err.includes('Invalid login') || err.includes('invalid_credentials')
          ? 'Incorrect email or password. Please try again.'
          : err
      );
    }
  }

  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <div className={styles.logoMark}>₳</div>
        <div className={styles.loadingDots}>
          <span /><span /><span />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {/* Background decoration */}
      <div className={styles.bgOrb1} aria-hidden="true" />
      <div className={styles.bgOrb2} aria-hidden="true" />
      <div className={styles.bgGrid}  aria-hidden="true" />

      <div className={styles.card}>
        {/* Logo */}
        <div className={styles.logoArea}>
          <div className={styles.logoIcon}>₳</div>
          <h1 className={styles.appName}>ArthaDesk</h1>
          <p className={styles.appTagline}>Restaurant Billing System</p>
        </div>

        {/* Divider */}
        <div className={styles.divider}>
          <span>Sign in to your restaurant</span>
        </div>

        {/* Form */}
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="email">Email address</label>
            <div className={styles.inputWrap}>
              <span className={styles.inputIcon}>✉</span>
              <input
                id="email"
                className={styles.input}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@restaurant.com"
                autoComplete="email"
                autoFocus
                disabled={submitting}
              />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="password">Password</label>
            <div className={styles.inputWrap}>
              <span className={styles.inputIcon}>🔒</span>
              <input
                id="password"
                className={styles.input}
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                disabled={submitting}
              />
              <button
                type="button"
                className={styles.eyeBtn}
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? 'Hide password' : 'Show password'}
              >
                {showPwd ? '🙈' : '👁'}
              </button>
            </div>
          </div>

          {error && (
            <div className={styles.errorBox} role="alert">
              <span>⚠</span> {error}
            </div>
          )}

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={submitting || !email || !password}
          >
            {submitting ? (
              <span className={styles.btnSpinner}>
                <span className={styles.spinner} />
                Signing in…
              </span>
            ) : (
              'Sign In →'
            )}
          </button>
        </form>

        <p className={styles.helpText}>
          Each restaurant has its own login.<br />
          Contact your administrator if you've forgotten your credentials.
        </p>
      </div>

      <div className={styles.footer}>
        ArthaDesk • Powered by Supabase • © {new Date().getFullYear()}
      </div>
    </div>
  );
}
