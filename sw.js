const CACHE_NAME = "ledger-cache-v1";
const SHELL_FILES = [
  "./index.html",
  "./app.js",
  "./lookup.js",
  "./categories.js",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first for API lookups (always want fresh data when online),
// cache-first for the app shell so the UI loads instantly / offline.
self.addEventListener("fetch", (event) => {
  const url = event.request.url;
  const isApi = url.includes("openlibrary.org") || url.includes("googleapis.com") || url.includes("books.google");

  if (isApi) {
    event.respondWith(
      fetch(event.request).catch(() => new Response(JSON.stringify({}), { headers: { "Content-Type": "application/json" } }))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (event.request.method === "GET" && response.ok && url.startsWith(self.location.origin)) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => cached);
    })
  );
});
