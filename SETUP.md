# ArthaDesk ↔ TABLEO Sync — Setup Guide

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        ArthaDesk PWA                            │
│  (React + TypeScript + Vite + Service Worker)                   │
│                                                                 │
│   Dashboard Page          Billing Page                          │
│   ┌──────────────┐        ┌──────────────┐                      │
│   │ useOrders()  │        │ useBilling() │                      │
│   └──────┬───────┘        └──────┬───────┘                      │
│          │                       │                              │
│          └──────── ordersApi.ts ─┘                              │
│                         │                                       │
│                    apiClient.ts                                 │
│               (x-api-key auth, retry)                           │
└─────────────────────┬───────────────────────────────────────────┘
                      │  HTTPS  (API key secured)
                      │
┌─────────────────────▼───────────────────────────────────────────┐
│              TABLEO Supabase Edge Functions                     │
│                                                                 │
│  GET  /orders-active        → returns active tables             │
│  GET  /orders-by-table/:id  → returns items for one table       │
│  POST /orders-mark-billed   → atomically marks orders billed    │
│                                                                 │
│  Auth: SYNC_API_SECRET_KEY env var                              │
│  DB:   TABLEO_SUPABASE_SERVICE_ROLE_KEY (bypasses RLS)          │
└─────────────────────┬───────────────────────────────────────────┘
                      │  Service Role (server-only)
                      │
┌─────────────────────▼───────────────────────────────────────────┐
│              TABLEO Supabase Database                           │
│  Table: orders                                                  │
│  - id, table_id, items (jsonb), status, billed_at,              │
│    idempotency_key                                              │
└─────────────────────────────────────────────────────────────────┘
```

---

## Prerequisites

- Node.js ≥ 18
- Supabase CLI: `npm install -g supabase`
- Two Supabase projects: **TABLEO** and **ArthaDesk**

---

## Step 1 — Clone & Install

```bash
git clone <repo-url>
cd tableo-arthadesk-sync
npm install
cp .env.example .env.local
```

---

## Step 2 — Set Up TABLEO Database

In your **TABLEO** Supabase project, run the migration:

```bash
# Using Supabase CLI
supabase db push --db-url "postgresql://postgres:<password>@db.<TABLEO_PROJECT>.supabase.co:5432/postgres" \
  < supabase/migrations/001_tableo_schema.sql

# OR paste contents directly into the Supabase SQL editor
```

---

## Step 3 — Set Up ArthaDesk Database

In your **ArthaDesk** Supabase project:

```bash
supabase db push --db-url "postgresql://postgres:<password>@db.<ARTHADESK_PROJECT>.supabase.co:5432/postgres" \
  < supabase/migrations/002_arthadesk_schema.sql
```

---

## Step 4 — Deploy Edge Functions to TABLEO Project

```bash
# Link to the TABLEO Supabase project
supabase link --project-ref <TABLEO_PROJECT_REF>

# Set secrets (server-side only — never in frontend env vars)
supabase secrets set \
  TABLEO_SUPABASE_URL="https://<TABLEO_PROJECT>.supabase.co" \
  TABLEO_SUPABASE_SERVICE_ROLE_KEY="<your_service_role_key>" \
  SYNC_API_SECRET_KEY="<your_strong_random_secret_32chars_min>" \
  ALLOWED_ORIGIN="https://your-arthadesk-domain.com"

# Deploy all three functions
supabase functions deploy orders-active
supabase functions deploy orders-by-table
supabase functions deploy orders-mark-billed
```

**Generate a strong secret key:**
```bash
openssl rand -base64 32
```

---

## Step 5 — Configure Frontend Environment

Edit `.env.local`:

```env
# ArthaDesk Supabase (your billing project)
VITE_ARTHADESK_SUPABASE_URL=https://<ARTHADESK_PROJECT>.supabase.co
VITE_ARTHADESK_SUPABASE_ANON_KEY=<arthadesk_anon_key>

# TABLEO Edge Functions
VITE_TABLEO_SYNC_API_URL=https://<TABLEO_PROJECT>.supabase.co/functions/v1
VITE_TABLEO_SYNC_API_KEY=<same_SYNC_API_SECRET_KEY_from_step_4>
```

> ⚠️ **The API key in VITE_ variables is visible in the browser bundle.**
> For production, add IP allowlisting or JWT auth on top of the API key.

---

## Step 6 — Run Locally

```bash
npm run dev
# Opens at http://localhost:5173
```

Test Edge Functions locally:
```bash
supabase functions serve --env-file .env.local
```

---

## Step 7 — Build & Deploy Frontend

```bash
npm run build
# Output in /dist — deploy to Vercel, Netlify, or Supabase Hosting

# Vercel
npx vercel --prod

# Netlify
npx netlify deploy --dir=dist --prod
```

---

## API Reference

### GET /functions/v1/orders-active
**Headers:** `x-api-key: <key>`

**Response:**
```json
{
  "tables": [
    {
      "table_id": "T1",
      "orders": [...],
      "total_items": 6,
      "total_amount": 400.00,
      "last_updated": "2024-01-15T10:30:00Z"
    }
  ],
  "total_tables": 3,
  "fetched_at": "2024-01-15T10:31:00Z",
  "success": true
}
```

---

### GET /functions/v1/orders-by-table?table_id=T1
**Headers:** `x-api-key: <key>`

**Response:**
```json
{
  "table_id": "T1",
  "orders": [...],
  "summary": {
    "total_items": 4,
    "total_qty": 8,
    "subtotal": 400.00,
    "gst_rate": 0.05,
    "gst_amount": 20.00,
    "grand_total": 420.00
  },
  "success": true
}
```

---

### POST /functions/v1/orders-mark-billed
**Headers:** `x-api-key: <key>`, `idempotency-key: <unique-key>`

**Body:**
```json
{
  "order_ids": ["uuid-1", "uuid-2"],
  "idempotency_key": "bill_T1_1705312260000_abc1234"
}
```

**Response (200):**
```json
{
  "billed_count": 2,
  "order_ids": ["uuid-1", "uuid-2"],
  "billed_at": "2024-01-15T10:35:00Z",
  "success": true
}
```

**Error Responses:**
- `400` — Validation failed
- `401` — Invalid API key
- `404` — Orders not found
- `409` — Orders already billed with different key
- `500` — Database error

---

## Edge Cases Handled

| Scenario | Handling |
|---|---|
| Two cashiers billing same table | `409 Conflict` on 2nd request; status check prevents double-billing |
| Duplicate API call (same key) | Idempotency cache returns cached result with `replayed: true` |
| Network cut during billing | Retry with same idempotency key → idempotent replay |
| Table updated during billing | Row count check detects partial update → `409` |
| Offline cashier | Service worker serves cached UI; bills queue in memory |
| Invalid order IDs | UUID validation + DB existence check before any update |

---

## GST Configuration

To change the GST rate, edit:

```typescript
// supabase/functions/orders-by-table/index.ts
const GST_RATE = 0.05; // Change to 0.12 for 12%, 0.18 for 18%

// src/utils/billing.ts
export const GST_RATE = 0.05;
```

---

## Security Checklist

- [x] API key auth on all Edge Functions
- [x] Service Role key never in frontend code
- [x] RLS enabled on all tables (no public access)
- [x] Input validation on all endpoints
- [x] CORS restricted to `ALLOWED_ORIGIN`
- [x] Idempotency prevents double-billing
- [x] HTTPS only (Supabase enforced)
- [ ] Add rate limiting (Supabase Edge Functions support)
- [ ] Add JWT auth for multi-cashier login (extend `verifyApiKey`)
- [ ] Move idempotency cache to Redis/Upstash for multi-instance

---

## Project Structure

```
tableo-arthadesk-sync/
├── src/
│   ├── api/
│   │   ├── client.ts          # Base HTTP client (auth, error handling)
│   │   └── ordersApi.ts       # TABLEO API calls (fetch, mark-billed)
│   ├── components/
│   │   ├── Layout.tsx/css     # App shell, nav
│   │   ├── TableCard.tsx/css  # Active table card
│   │   ├── LoadingSpinner.tsx # Spinner + skeleton
│   │   ├── ErrorState.tsx     # Error display
│   │   ├── InstallPrompt.tsx  # PWA install banner
│   │   └── OfflineBanner.tsx  # Network status
│   ├── hooks/
│   │   ├── useOrders.ts       # Orders polling hook
│   │   ├── useBilling.ts      # Billing workflow hook
│   │   └── useInstallPrompt.ts# PWA install hook
│   ├── pages/
│   │   ├── Dashboard.tsx/css  # Active tables view
│   │   └── BillingPage.tsx/css# Bill generation
│   ├── services/
│   │   └── supabase.ts        # ArthaDesk Supabase client
│   ├── styles/
│   │   ├── globals.css        # Design tokens, animations
│   │   └── theme.ts           # TypeScript theme constants
│   ├── types/index.ts         # All TypeScript types
│   ├── utils/
│   │   ├── billing.ts         # Calculations, formatters
│   │   ├── logger.ts          # Structured logger
│   │   ├── retry.ts           # Exponential backoff
│   │   └── validators.ts      # Input validation
│   ├── App.tsx                # Router + lazy loading
│   └── main.tsx               # Entry point + SW registration
│
├── supabase/
│   ├── functions/
│   │   ├── _shared/
│   │   │   ├── auth.ts        # API key verification
│   │   │   ├── cors.ts        # CORS + response helpers
│   │   │   ├── db.ts          # Supabase admin client
│   │   │   └── types.ts       # Shared types + validation
│   │   ├── orders-active/index.ts
│   │   ├── orders-by-table/index.ts
│   │   └── orders-mark-billed/index.ts
│   └── migrations/
│       ├── 001_tableo_schema.sql
│       └── 002_arthadesk_schema.sql
│
├── public/
│   ├── manifest.json          # PWA manifest
│   ├── service-worker.js      # Caching + offline
│   ├── offline.html           # Offline fallback page
│   └── icons/                 # App icons (add 8 sizes)
│
├── index.html
├── vite.config.ts
├── tsconfig.json
├── package.json
└── .env.example
```
