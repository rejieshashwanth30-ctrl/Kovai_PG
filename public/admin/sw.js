/**
 * Kovai PG Admin — Dedicated Admin-Only Service Worker
 * Hosted at /admin/sw.js so browser scope is strictly limited to /admin/.
 *
 * Security rules:
 * - NEVER caches /api/*, /auth/*, mutations (POST/PATCH/PUT/DELETE), or private admin HTML.
 * - Admin HTML navigations are strictly network-first with fallback to static /admin/offline.html.
 * - Only immutable static brand & build assets are cached.
 */
const ADMIN_CACHE_NAME = "kovai-pg-admin-v1";
const PRECACHE_URLS = [
  "/admin/offline.html",
  "/admin/manifest.webmanifest",
  "/brand/kovaipg-logo.png",
  "/brand/kovaipg-icon-180.png",
  "/brand/kovaipg-icon-192.png",
  "/brand/kovaipg-icon-384.png",
  "/brand/kovaipg-icon-512.png",
];

const NEVER_CACHE_PREFIXES = [
  "/api/",
  "/auth/",
  "/_next/data/",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(ADMIN_CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("kovai-pg-admin-") && k !== ADMIN_CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (data.type === "CLEAR_ADMIN_CACHES") {
    event.waitUntil(
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) => k.startsWith("kovai-pg-admin-"))
              .map((k) => caches.delete(k))
          )
        )
    );
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept or cache API, Auth, or Next.js data requests
  if (NEVER_CACHE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return;
  }

  // Never cache Authorization-bearing requests
  if (request.headers.has("authorization")) {
    return;
  }

  // Admin HTML navigation: strictly network-only (never persist private HTML in Cache Storage)
  if (request.mode === "navigate") {
    if (!url.pathname.startsWith("/admin")) return;
    event.respondWith(
      fetch(request).catch(() => caches.match("/admin/offline.html"))
    );
    return;
  }

  // Safe immutable static assets only (brand identity & content-hashed Next.js assets)
  if (url.pathname.startsWith("/brand/") || url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (!res.ok || res.status !== 200) return res;
            const cacheControl = (res.headers.get("cache-control") || "").toLowerCase();
            if (cacheControl.includes("no-store") || cacheControl.includes("private")) {
              return res;
            }
            const copy = res.clone();
            caches.open(ADMIN_CACHE_NAME).then((cache) => cache.put(request, copy));
            return res;
          })
      )
    );
  }
});
