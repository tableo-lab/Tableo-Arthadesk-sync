import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { setApiConfig } from '@/api/client';
import { Layout } from '@/components/Layout';
import { OfflineBanner } from '@/components/OfflineBanner';
import { InstallPrompt } from '@/components/InstallPrompt';

const LoginPage   = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const Dashboard   = lazy(() => import('@/pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const BillingPage = lazy(() => import('@/pages/BillingPage').then((m) => ({ default: m.BillingPage })));

// ── Inline page loader — no CSS dependency ────────────────────────────────────
function PageLoader() {
  return (
    <div style={{
      minHeight: '100dvh', display: 'flex', alignItems: 'center',
      justifyContent: 'center', background: '#fff7ed',
      flexDirection: 'column', gap: '1.25rem',
    }}>
      <div style={{
        width: 56, height: 56, background: 'linear-gradient(135deg,#f97316,#fb923c)',
        borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'white', fontSize: '1.5rem', fontWeight: 800,
        boxShadow: '0 4px 16px rgba(249,115,22,0.3)',
      }}>₳</div>
      <div style={{
        width: 32, height: 32, borderRadius: '50%',
        border: '3px solid #fed7aa', borderTopColor: '#f97316',
        animation: 'spin 0.75s linear infinite',
      }} />
    </div>
  );
}

// ── FIX #4: ApiConfigurator sets config synchronously when profile exists ──────
// By the time children render, config is already set (no useEffect delay).
function ApiConfigurator({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();

  // Set synchronously on every render while profile is present.
  // This is safe because setApiConfig just updates two module-level variables.
  if (profile?.tableo_api_url && profile?.tableo_api_key) {
    setApiConfig(profile.tableo_api_url, profile.tableo_api_key);
  }

  return <>{children}</>;
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user)   return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={
          user
            ? <Navigate to="/" replace />
            : <Suspense fallback={<PageLoader />}><LoginPage /></Suspense>
        }
      />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <ApiConfigurator>
              <Layout>
                <Suspense fallback={
                  <div style={{ padding: '3rem', textAlign: 'center', color: '#a8a29e' }}>
                    Loading…
                  </div>
                }>
                  <Routes>
                    <Route path="/"        element={<Dashboard />} />
                    <Route path="/billing" element={<BillingPage />} />
                    <Route path="*"        element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </Layout>
            </ApiConfigurator>
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <OfflineBanner />
        <AppRoutes />
        <InstallPrompt />
      </AuthProvider>
    </BrowserRouter>
  );
}
