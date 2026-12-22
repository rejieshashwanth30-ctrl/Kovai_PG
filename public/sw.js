const CACHE_NAME = "kovai-pg-shell-v5";
const SHELL_URLS = [
  "/",
  "/offline",
  "/brand/kovaipg-logo.png",
  "/brand/kovaipg-icon-192.png",
  "/brand/kovaipg-icon-512.png",
  "/manifest.webmanifest",
];

// Never cache API responses, auth routes, marketplace/explore data, or private dashboards
const BYPASS_PREFIXES = ["/api/", "/auth/", "/student", "/owner", "/admin", "/login", "/register", "/explore", "/property/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (BYPASS_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/offline"))
    );
    return;
  }

  // Only cache immutable brand identity assets; never cache property photos or demo images
  if (url.pathname.startsWith("/brand/")) {
    event.respondWith(
      caches.match(event.request).then(
        (cached) =>
          cached ||
          fetch(event.request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return res;
          })
      )
    );
  }
});
