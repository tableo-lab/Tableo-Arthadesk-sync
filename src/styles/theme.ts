export const theme = {
  colors: {
    // Primary — Orange
    primary: {
      50:  '#fff7ed',
      100: '#ffedd5',
      200: '#fed7aa',
      300: '#fdba74',
      400: '#fb923c',
      500: '#f97316',  // Main brand
      600: '#ea6c0a',
      700: '#c2570c',
      800: '#9a3412',
      900: '#7c2d12',
    },
    // Neutral
    neutral: {
      0:   '#ffffff',
      50:  '#fafaf9',
      100: '#f5f5f4',
      200: '#e7e5e4',
      300: '#d6d3d1',
      400: '#a8a29e',
      500: '#78716c',
      600: '#57534e',
      700: '#44403c',
      800: '#292524',
      900: '#1c1917',
    },
    // Semantic
    success: '#16a34a',
    warning: '#d97706',
    error:   '#dc2626',
    info:    '#2563eb',
    // Status badges
    active:    '#f97316',
    billed:    '#16a34a',
    completed: '#6366f1',
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    '2xl': '48px',
    '3xl': '64px',
  },
  radius: {
    sm: '6px',
    md: '10px',
    lg: '16px',
    xl: '24px',
    full: '9999px',
  },
  shadow: {
    sm: '0 1px 3px rgba(0,0,0,0.08)',
    md: '0 4px 12px rgba(0,0,0,0.08)',
    lg: '0 8px 24px rgba(0,0,0,0.10)',
    orange: '0 4px 16px rgba(249,115,22,0.25)',
  },
  font: {
    display: "'DM Serif Display', Georgia, serif",
    body: "'DM Sans', system-ui, sans-serif",
    mono: "'JetBrains Mono', 'Fira Code', monospace",
  },
} as const;
