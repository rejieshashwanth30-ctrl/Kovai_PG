# Anonymous Visitor Analytics — Developer Guide

Kovai PG uses a first-party, privacy-conscious, database-backed visitor analytics system exposed strictly inside the Admin Portal (`/admin` and `/admin/analytics`). No third-party analytics SDKs are used.

---

## 1. Visitor Identity & Cookie Configuration

- **Cookie name:** `kovaipg_vid`
- **Generation:** Server-issued cryptographically random UUID v4 (`crypto.randomUUID()`).
- **Optional HMAC signing:** When the server-only env var `VISITOR_COOKIE_SECRET` (≥ 16 chars, **never** prefixed with `NEXT_PUBLIC_`) is set, cookies are issued as `v1.<uuid-v4>.<hmac-sha256-base64url>` and verified with `crypto.timingSafeEqual`. Without it, cookies use validated UUID v4 values.
- **Attributes:** `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` (production / HTTPS), `Max-Age=31536000` (1 year).
- **Invalid/tampered cookie handling:** Silently treated as a new visitor — the server issues a fresh valid cookie and never crashes the request.
- **Client body spoofing:** `POST /api/analytics/visitor` and `POST /api/analytics/heartbeat` use strict Zod `.strict()` schemas and reject any client-supplied `timestamp` or `visitorId` fields with `400`.
- **Early cookie issuance:** `src/proxy.ts` (`src/utils/supabase/middleware.ts`) mints `kovaipg_vid` on initial public HTML `GET` navigations (excluding bots, prefetches, `/api/*`, `/admin/*`, and `/auth/*`) without writing to Postgres, so concurrent tabs/requests immediately share the same visitor identity.

---

## 2. Database Schema & Source of Truth

All counts are stored in **Neon PostgreSQL** via Prisma (`prisma/upgrade-visitor-analytics.ts`). Process memory (`Map` / module globals) is **never** used as a source of truth, making the system safe across Vercel serverless cold starts and multiple instances.

### `anonymous_visitors`
One row per unique anonymous browser/device identifier:
- `visitor_id` (`UNIQUE`), `first_seen_at`, `last_seen_at`, `first_path`, `last_path`, `first_referrer` (external origin hostname only), `page_views`, `created_at`, `updated_at`
- Indexes: `visitor_id` (unique), `last_seen_at`, `first_seen_at`, `created_at`

### `anonymous_visitor_days`
One row per `(visitor_id, day)` in `Asia/Kolkata`:
- `visitor_id` (FK → `anonymous_visitors.visitor_id ON DELETE CASCADE`), `day` (`DATE`), `is_new`, `page_views`, `created_at`
- Indexes: `UNIQUE (visitor_id, day)`, `(day, is_new)`

---

## 3. Metric Definitions

All calendar boundaries use **`Asia/Kolkata` (`IST`)**. Week boundaries are Monday–Sunday.

| Metric | Definition |
| --- | --- |
| **Unique Visitors** | `COUNT(*)` on `anonymous_visitors` (lifetime distinct anonymous browser/device identities). |
| **Today** | `COUNT(DISTINCT visitor_id)` in `anonymous_visitor_days` where `day = today (IST)`. Returning visitors count once per calendar day. |
| **New Visitors Today** | Visitors active today whose authoritative `first_seen_at` (in `Asia/Kolkata`) equals today. |
| **Returning Visitors Today** | Visitors active today whose authoritative `first_seen_at` (in `Asia/Kolkata`) is earlier than today. |
| **This Week** | `COUNT(DISTINCT visitor_id)` across `day >= monday (IST)`. |
| **This Month** | `COUNT(DISTINCT visitor_id)` across `day >= first_of_month (IST)`. |
| **Live Visitors (Live Now)** | `COUNT(DISTINCT visitor_id)` on `anonymous_visitors` where `last_seen_at >= serverNow - 90 seconds`. |
| **Total Page Views** | `SUM(page_views)` across `anonymous_visitors` (distinct from unique visitors; incremented only on page navigation, never on heartbeats, API calls, or assets). |

---

## 4. Concurrency, Race Conditions & Write Throttling

- **`POST /api/analytics/visitor`** runs a single atomic PostgreSQL CTE `INSERT ... ON CONFLICT ("visitor_id") DO UPDATE` joined with `INSERT INTO "anonymous_visitor_days" ... ON CONFLICT ("visitor_id", "day") DO UPDATE`.
  - Concurrent first visits sharing the same cookie cannot produce duplicate rows.
  - `GREATEST("last_seen_at", EXCLUDED."last_seen_at")` ensures older concurrent requests never overwrite newer timestamps.
  - `is_new` is derived atomically inside PostgreSQL from `first_seen_at` in `Asia/Kolkata`.
- **`POST /api/analytics/heartbeat`**:
  - Fires every **35 seconds** (`HEARTBEAT_INTERVAL_MS = 35_000`) only when `document.visibilityState === "visible"` and `navigator.onLine !== false`.
  - Enforces a **20-second** atomic DB write throttle (`WHERE "last_seen_at" < now - 20s`).
  - Never creates new visitor rows on missing or invalid cookies.
  - Uses `GREATEST(...)` so concurrent tabs cannot regress `last_seen_at`.
  - Ensures tabs kept open past midnight IST create a carryover daily row with `page_views = 0`.
- **Live window:** `LIVE_WINDOW_SECONDS = 90`. Presence is derived dynamically; `beforeunload`/`unload` are intentionally not used.
- **Admin polling:** Refreshes every **20 seconds** (`ADMIN_POLL_INTERVAL_MS = 20_000`) while visible. `GET /api/admin/analytics/visitors` is strictly read-only and never updates visitor activity.

---

## 5. Authorization, Rate Limiting & PWA Safety

- `POST /api/analytics/visitor`: Public write-only (`40 req/min/IP`), returns `{ ok: true }` only — never exposes aggregate counts or raw IDs. Excluded from Supabase Auth middleware round-trips in `src/proxy.ts`.
- `POST /api/analytics/heartbeat`: Public write-only (`30 req/min/IP`), returns `{ ok: true, updated | skipped }`.
- `GET /api/admin/analytics/visitors`: Strictly **Admin-only** via `requireRole(["admin"])` + `Cache-Control: private, no-store` (`60 req/min/IP`):
  - Unauthenticated → `401`
  - Student → `403`
  - Owner → `403`
  - Admin → `200`
- Admin PWA service worker (`public/admin/sw.js`) excludes all `/api/` paths from caching.
- If the analytics endpoint or database is temporarily unavailable, the public website remains unaffected and the Admin UI displays `"Analytics temporarily unavailable"` rather than `0`.

---

## 6. Privacy, Bot Filtering & Known Limitations

- **Why fingerprinting is NOT used:** Canvas, audio, font, screen, and hardware fingerprinting are intentionally excluded to respect student and owner privacy.
- **Why IP is NOT used as identity:** College Wi-Fi networks share a single public IP across hundreds of students, while mobile networks rotate IPs frequently. IP is used only ephemerally for rate limiting and is never stored in visitor tables.
- **Data excluded:** No names, emails, phones, WhatsApp numbers, Supabase user IDs, full URLs/query strings, or raw User-Agent strings are stored. Referrers store only external origin hostnames.
- **Bot filtering:** Conservative User-Agent regex skips obvious crawlers, headless browsers, link previewers, and CLI fetchers without blocking legitimate browsers.
- **Retention:** Retain `anonymous_visitors` rows for historical lifetime uniqueness; do not aggressively purge `visitor_id` rows, or returning browsers will appear as new unique visitors. `anonymous_visitor_days` stores at most 1 compact row per visitor per IST calendar day and may be aggregated/archived only after the desired reporting horizon.
- **Known limitations:** Clearing cookies, using private/incognito browsing, or switching browsers/devices causes the same person to be counted as a separate anonymous visitor. **Always describe this metric as "Unique Visitors" (anonymous browser/device visitors), never as an exact count of individual people.**
