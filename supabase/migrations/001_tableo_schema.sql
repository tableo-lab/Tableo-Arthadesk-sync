-- ============================================================
-- TABLEO Database Schema (Source — Order System)
-- Run this on your TABLEO Supabase project
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── orders table ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id         TEXT          NOT NULL,
  items            JSONB         NOT NULL DEFAULT '[]'::jsonb,
  status           TEXT          NOT NULL DEFAULT 'active'
                                 CHECK (status IN ('active', 'completed', 'billed')),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),

  -- Billing audit trail
  billed_at        TIMESTAMPTZ,
  idempotency_key  TEXT,           -- Stores the key that billed this order

  -- Constraints
  CONSTRAINT items_is_array CHECK (jsonb_typeof(items) = 'array'),
  CONSTRAINT idempotency_unique UNIQUE (idempotency_key)
    DEFERRABLE INITIALLY DEFERRED  -- Allows batch insert before commit check
);

-- ── Indexes ───────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_orders_status     ON orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_table_id   ON orders (table_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_table_status
  ON orders (table_id, status)
  WHERE status = 'active';          -- Partial index for hot path

-- ── Auto-update updated_at ────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Row Level Security ────────────────────────────────────────────────────────
-- The Edge Functions use the SERVICE_ROLE key and bypass RLS.
-- Anon/authenticated users should NOT access orders directly.
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- No public access — all access goes through Edge Functions
CREATE POLICY "deny_all_anon"
  ON orders FOR ALL
  TO anon
  USING (false);

-- ── Sample data (for development/testing) ────────────────────────────────────
INSERT INTO orders (table_id, items, status) VALUES
  ('T1', '[
    {"item_id":"item_001","name":"Masala Dosa","qty":2,"price":120},
    {"item_id":"item_002","name":"Filter Coffee","qty":2,"price":40}
  ]', 'active'),
  ('T1', '[
    {"item_id":"item_003","name":"Vada","qty":4,"price":30}
  ]', 'active'),
  ('T2', '[
    {"item_id":"item_001","name":"Masala Dosa","qty":1,"price":120},
    {"item_id":"item_004","name":"Lassi","qty":2,"price":60}
  ]', 'active'),
  ('T3', '[
    {"item_id":"item_005","name":"Biryani (Veg)","qty":3,"price":180},
    {"item_id":"item_006","name":"Raita","qty":3,"price":35}
  ]', 'active');
