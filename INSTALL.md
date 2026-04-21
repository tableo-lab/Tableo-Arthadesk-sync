# 📦 ArthaDesk Sync — Complete Install Guide

---

## ❗ Why Does index.html Show a Blank Page?

**You CANNOT open index.html directly by double-clicking it.**

This is a React app. It needs a development server or must be built first.

```
✗ Wrong:  Double-click index.html  →  Blank page
✓ Correct: npm run dev             →  Opens in browser automatically
```

---

## 🧰 What You Need (Install These First)

### 1. Node.js (required)
Download from: https://nodejs.org
- Choose **LTS version** (e.g. 20.x)
- After install, verify: open Terminal / Command Prompt and type:
  ```
  node --version
  ```
  Should show: `v20.x.x` or similar

### 2. Supabase CLI (required for Edge Functions)
```bash
npm install -g supabase
```
Verify: `supabase --version`

### 3. A code editor (recommended)
Download VS Code: https://code.visualstudio.com

---

## 🗂 Understanding the System

```
You manage TWO Supabase projects:

┌──────────────────────────────────────────────────┐
│  TABLEO Project (one per restaurant)             │
│  - Holds live orders from the POS system         │
│  - You deploy 3 Edge Functions here              │
│  - ABC Restaurant → ABC TABLEO project           │
│  - HJK Restaurant → HJK TABLEO project           │
└──────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────┐
│  ArthaDesk Project (ONE shared project)          │
│  - Holds user login accounts                     │
│  - Holds billing logs                            │
│  - Each restaurant user sees ONLY their data     │
└──────────────────────────────────────────────────┘
```

---

## 🚀 Step-by-Step Setup

---

### STEP 1 — Download & Extract

1. Download the ZIP file
2. Extract it to a folder, e.g. `C:\Projects\arthadesk` or `~/projects/arthadesk`
3. Open Terminal (Mac/Linux) or Command Prompt (Windows) in that folder

```bash
cd path/to/tableo-arthadesk-sync
```

---

### STEP 2 — Install Dependencies

```bash
npm install
```

This downloads all required libraries. Takes 1–2 minutes.

---

### STEP 3 — Create Supabase Projects

Go to https://supabase.com → Create Account (free)

**Create these projects:**

| Project Name           | Purpose                         |
|------------------------|---------------------------------|
| `arthadesk-main`       | User logins, billing logs       |
| `tableo-abc`           | ABC Restaurant TABLEO orders    |
| `tableo-hjk`           | HJK Restaurant TABLEO orders    |

For each project, save these values (you'll need them):
- **Project URL**: `https://xxxxx.supabase.co`
- **Anon Key** (under Settings → API → Project API Keys)
- **Service Role Key** (same page — keep this secret!)

---

### STEP 4 — Set Up ArthaDesk Database

1. Open **arthadesk-main** project in Supabase dashboard
2. Click **SQL Editor** in the left sidebar
3. Paste the contents of `supabase/migrations/002_arthadesk_schema.sql` → Run
4. Then paste `supabase/migrations/003_restaurant_profiles.sql` → Run

---

### STEP 5 — Create Restaurant Users

Still in **arthadesk-main**:

1. Go to **Authentication** → **Users** → **Add User** → **Create New User**

**ABC Restaurant:**
- Email: `abc@yourapp.com`
- Password: `StrongPassword123!`
- Check ✅ "Auto Confirm User"
- After creating: **copy the User UUID** (e.g. `a1b2c3d4-...`)

**HJK Restaurant:**
- Email: `hjk@yourapp.com`
- Password: `StrongPassword456!`
- Copy User UUID

2. Go back to **SQL Editor**, paste and run this (replace the UUIDs):

```sql
INSERT INTO restaurant_profiles
  (user_id, restaurant_name, restaurant_code, tableo_api_url, tableo_api_key, gst_rate)
VALUES
  (
    'PASTE_ABC_USER_UUID_HERE',
    'ABC Restaurant',
    'ABC',
    'https://YOUR_ABC_TABLEO_PROJECT.supabase.co/functions/v1',
    'abc_secret_key_32chars_minimum_here',
    0.05
  ),
  (
    'PASTE_HJK_USER_UUID_HERE',
    'HJK Restaurant',
    'HJK',
    'https://YOUR_HJK_TABLEO_PROJECT.supabase.co/functions/v1',
    'hjk_secret_key_32chars_minimum_here',
    0.05
  );
```

> 💡 **tableo_api_key**: Make a random strong string (min 32 chars). You'll use the SAME key when deploying the Edge Functions.
> Generate one: open Terminal and run `openssl rand -base64 32`

---

### STEP 6 — Set Up TABLEO Databases

Do this for **each restaurant's TABLEO project** (`tableo-abc`, `tableo-hjk`):

1. Open TABLEO project → SQL Editor
2. Paste `supabase/migrations/001_tableo_schema.sql` → Run

---

### STEP 7 — Deploy Edge Functions

Do this for **each restaurant** separately.

#### For ABC Restaurant:

```bash
# Link to ABC's TABLEO project
supabase link --project-ref YOUR_ABC_TABLEO_PROJECT_REF

# Set secrets (server-side only — never exposed to browser)
supabase secrets set \
  TABLEO_SUPABASE_URL="https://YOUR_ABC_TABLEO.supabase.co" \
  TABLEO_SUPABASE_SERVICE_ROLE_KEY="YOUR_ABC_SERVICE_ROLE_KEY" \
  SYNC_API_SECRET_KEY="abc_secret_key_32chars_minimum_here" \
  ALLOWED_ORIGIN="https://your-arthadesk-domain.com"

# Deploy the 3 functions
supabase functions deploy orders-active
supabase functions deploy orders-by-table
supabase functions deploy orders-mark-billed
```

#### For HJK Restaurant:

```bash
supabase link --project-ref YOUR_HJK_TABLEO_PROJECT_REF

supabase secrets set \
  TABLEO_SUPABASE_URL="https://YOUR_HJK_TABLEO.supabase.co" \
  TABLEO_SUPABASE_SERVICE_ROLE_KEY="YOUR_HJK_SERVICE_ROLE_KEY" \
  SYNC_API_SECRET_KEY="hjk_secret_key_32chars_minimum_here" \
  ALLOWED_ORIGIN="https://your-arthadesk-domain.com"

supabase functions deploy orders-active
supabase functions deploy orders-by-table
supabase functions deploy orders-mark-billed
```

> **Where is the Project Ref?**
> Supabase Dashboard → Your Project → Settings → General → **Reference ID**

---

### STEP 8 — Configure Frontend (.env.local)

Create a file called `.env.local` in the project root folder:

```env
# ArthaDesk shared project
VITE_ARTHADESK_SUPABASE_URL=https://YOUR_ARTHADESK_MAIN_PROJECT.supabase.co
VITE_ARTHADESK_SUPABASE_ANON_KEY=eyJhbGci...your_anon_key_here
```

> 🔐 The TABLEO API URLs and keys are stored PER RESTAURANT in the database
> (restaurant_profiles table). You do NOT need to put them in .env.local.

---

### STEP 9 — Run the App Locally

```bash
npm run dev
```

✅ This will print: `Local: http://localhost:5173`
Open that URL in your browser.

You should see the **Login page**. Sign in with:
- `abc@yourapp.com` → sees ABC Restaurant data
- `hjk@yourapp.com` → sees HJK Restaurant data

---

### STEP 10 — Build for Production

```bash
npm run build
```

This creates a `dist/` folder. Deploy it to any static host:

#### Option A — Vercel (easiest, free)
```bash
npm install -g vercel
vercel --prod
```
Add your env vars in Vercel Dashboard → Settings → Environment Variables

#### Option B — Netlify (free)
```bash
npm install -g netlify-cli
netlify deploy --dir=dist --prod
```

#### Option C — Supabase Hosting
```bash
supabase link --project-ref YOUR_ARTHADESK_PROJECT_REF
npx supabase serve  # or deploy via dashboard
```

---

## 📱 Installing as a Mobile App (PWA)

### On Android:
1. Open the app URL in Chrome
2. Tap the **3-dot menu** (⋮) → "Add to Home Screen"
3. Tap "Add"

### On iPhone / iPad:
1. Open the app URL in Safari
2. Tap the **Share button** (□↑)
3. Scroll down → "Add to Home Screen"
4. Tap "Add"

### On Desktop (Chrome/Edge):
1. Open the app URL
2. Click the **install icon** (⊕) in the address bar
3. Click "Install"

---

## 🔄 How Multi-Restaurant Data Isolation Works

```
abc@yourapp.com logs in
    ↓
AuthContext loads restaurant_profiles WHERE user_id = abc_uuid
    ↓
Profile contains: tableo_api_url = "https://tableo-abc.supabase.co/..."
                  tableo_api_key  = "abc_secret_key..."
    ↓
All API calls go to ABC's TABLEO project only
ABC's billing_log entries tagged with abc_uuid
    ↓
hjk@yourapp.com logs in → sees ONLY HJK data (RLS enforced)
```

**Supabase RLS** (Row Level Security) ensures:
- `billing_log`: `WHERE user_id = auth.uid()` — each user sees only their bills
- `synced_orders`: same isolation
- `restaurant_profiles`: each user sees only their own profile

---

## 🔧 Troubleshooting

| Problem | Fix |
|---|---|
| Blank page on `npm run dev` | Check the terminal — is there a red error? Run `npm install` first |
| "Missing env vars" warning | Create `.env.local` with your Supabase URL and anon key |
| Login not working | Check email is confirmed in Supabase Auth dashboard |
| No orders showing | Check that TABLEO Edge Functions are deployed and API key matches |
| Edge Function 401 error | SYNC_API_SECRET_KEY in Supabase secrets must match tableo_api_key in restaurant_profiles |
| CORS error | Set ALLOWED_ORIGIN secret to your frontend URL |

---

## 📋 Quick Reference

```
Project Folder Structure:
tableo-arthadesk-sync/
├── src/            ← React app source
├── supabase/       ← Edge Functions + SQL migrations
├── public/         ← PWA assets (manifest, service worker)
├── .env.local      ← YOUR config (create this file)
├── package.json    ← npm config
└── INSTALL.md      ← This file

Key Commands:
npm install         ← First time setup
npm run dev         ← Run locally (http://localhost:5173)
npm run build       ← Build for production (creates /dist)
npm run typecheck   ← Check TypeScript errors
```

---

## ❓ Need Help?

If something isn't working:
1. Run `npm run typecheck` — shows any code errors
2. Open browser DevTools (F12) → Console tab — shows runtime errors
3. Check Supabase Dashboard → Edge Functions → Logs for API errors
