/**
 * Decommissioning stub for the legacy root-scoped public service worker.
 * Kovai PG public pages are NOT a PWA; only /admin/ has a dedicated PWA service worker.
 * Any browser that previously installed /sw.js will clean up old public caches and unregister.
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("kovai-pg-shell-"))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: "window" }))
      .then(() => undefined)
  );
});
