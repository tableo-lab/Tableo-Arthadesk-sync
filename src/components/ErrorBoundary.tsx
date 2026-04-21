import React from 'react';

interface Props   { children: React.ReactNode; }
interface State   { hasError: boolean; error: Error | null; }

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100dvh', display: 'flex', alignItems: 'center',
          justifyContent: 'center', background: '#fff7ed',
          padding: '2rem', fontFamily: 'system-ui, sans-serif',
        }}>
          <div style={{
            background: 'white', border: '1px solid #fed7aa',
            borderRadius: 20, padding: '2.5rem 2rem',
            maxWidth: 420, width: '100%', textAlign: 'center',
            boxShadow: '0 8px 32px rgba(249,115,22,0.12)',
          }}>
            <div style={{
              width: 60, height: 60,
              background: 'linear-gradient(135deg,#f97316,#fb923c)',
              borderRadius: 16, display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: 'white', fontSize: '1.75rem',
              margin: '0 auto 1.25rem', boxShadow: '0 4px 12px rgba(249,115,22,0.3)',
            }}>⚠</div>
            <h2 style={{ color: '#1c1917', marginBottom: '0.5rem', fontSize: '1.25rem' }}>
              Something went wrong
            </h2>
            <p style={{ color: '#78716c', fontSize: '0.875rem', marginBottom: '1.5rem', lineHeight: 1.6 }}>
              {this.state.error?.message ?? 'An unexpected error occurred.'}
            </p>
            <button
              onClick={() => { this.setState({ hasError: false, error: null }); window.location.href = '/'; }}
              style={{
                background: '#f97316', color: 'white', border: 'none',
                borderRadius: 10, padding: '0.7rem 1.5rem',
                fontSize: '0.9rem', fontWeight: 700, cursor: 'pointer',
              }}
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
