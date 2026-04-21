-- ============================================================
-- ArthaDesk Database Schema (Destination — Billing System)
-- Run this on your ArthaDesk Supabase project
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── synced_orders — local cache of TABLEO orders ──────────────────────────────
CREATE TABLE IF NOT EXISTS synced_orders (
  id              UUID          PRIMARY KEY,
  table_id        TEXT          NOT NULL,
  items           JSONB         NOT NULL DEFAULT '[]'::jsonb,
  status          TEXT          NOT NULL DEFAULT 'active',
  created_at      TIMESTAMPTZ   NOT NULL,
  synced_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  billed_at       TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_synced_orders_status   ON synced_orders (status);
CREATE INDEX IF NOT EXISTS idx_synced_orders_table_id ON synced_orders (table_id);

ALTER TABLE synced_orders ENABLE ROW LEVEL SECURITY;

-- Allow the authenticated user (cashier) to read
CREATE POLICY "authenticated_read"
  ON synced_orders FOR SELECT
  TO authenticated
  USING (true);

-- Allow server-side writes (via service role from Edge Function / backend)
-- Anon cannot write
CREATE POLICY "deny_anon_write"
  ON synced_orders FOR INSERT
  TO anon
  USING (false);

-- ── billing_log — permanent audit trail ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS billing_log (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id         TEXT          NOT NULL,
  order_ids        TEXT[]        NOT NULL,
  grand_total      NUMERIC(10,2) NOT NULL,
  idempotency_key  TEXT          NOT NULL UNIQUE,
  billed_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  billed_by        TEXT,         -- cashier user id (future: auth.uid())
  notes            TEXT
);

CREATE INDEX IF NOT EXISTS idx_billing_log_table_id  ON billing_log (table_id);
CREATE INDEX IF NOT EXISTS idx_billing_log_billed_at ON billing_log (billed_at DESC);

ALTER TABLE billing_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated_read_billing"
  ON billing_log FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "deny_anon_billing"
  ON billing_log FOR ALL
  TO anon
  USING (false);
