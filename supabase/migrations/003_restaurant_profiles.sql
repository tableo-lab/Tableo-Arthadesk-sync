-- ============================================================
-- Multi-Restaurant Profile Schema
-- Run on your ArthaDesk Supabase project
-- ============================================================

-- ── restaurant_profiles — one row per restaurant/user ────────────────────────
CREATE TABLE IF NOT EXISTS restaurant_profiles (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID          NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  restaurant_name   TEXT          NOT NULL,
  restaurant_code   TEXT          NOT NULL,   -- "ABC", "HJK" short code
  tableo_api_url    TEXT          NOT NULL,   -- https://<TABLEO_PROJECT>.supabase.co/functions/v1
  tableo_api_key    TEXT          NOT NULL,   -- sync API key for this restaurant's TABLEO
  gst_rate          NUMERIC(5,4)  NOT NULL DEFAULT 0.05,
  currency          TEXT          NOT NULL DEFAULT 'INR',
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT user_unique UNIQUE (user_id),
  CONSTRAINT code_unique UNIQUE (restaurant_code)
);

-- Only the owner can see their own profile
ALTER TABLE restaurant_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner_select"
  ON restaurant_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "owner_update"
  ON restaurant_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- ── SAMPLE SETUP: Create two restaurant users ─────────────────────────────────
-- Step 1: Go to Supabase Dashboard → Authentication → Users → Create user
--   ABC Restaurant: abc@yourapp.com  / strongpassword1
--   HJK Restaurant: hjk@yourapp.com  / strongpassword2
--
-- Step 2: After creating users, insert their profiles:
-- (Replace the UUIDs with the actual user IDs from Supabase Auth)

-- INSERT INTO restaurant_profiles
--   (user_id, restaurant_name, restaurant_code, tableo_api_url, tableo_api_key, gst_rate)
-- VALUES
--   (
--     '<ABC_USER_UUID>',
--     'ABC Restaurant',
--     'ABC',
--     'https://<ABC_TABLEO_PROJECT>.supabase.co/functions/v1',
--     '<ABC_TABLEO_SYNC_API_KEY>',
--     0.05
--   ),
--   (
--     '<HJK_USER_UUID>',
--     'HJK Restaurant',
--     'HJK',
--     'https://<HJK_TABLEO_PROJECT>.supabase.co/functions/v1',
--     '<HJK_TABLEO_SYNC_API_KEY>',
--     0.05
--   );

-- ── Update billing_log to scope by user ──────────────────────────────────────
ALTER TABLE billing_log
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

-- Ensure each user only sees their own billing logs
DROP POLICY IF EXISTS "authenticated_read_billing" ON billing_log;

CREATE POLICY "owner_read_billing"
  ON billing_log FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "owner_insert_billing"
  ON billing_log FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- ── Update synced_orders to scope by user ────────────────────────────────────
ALTER TABLE synced_orders
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

DROP POLICY IF EXISTS "authenticated_read" ON synced_orders;

CREATE POLICY "owner_read_synced"
  ON synced_orders FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
