/* Offline shell cache only — the demo seed files are fetched fresh. */
const CACHE = "s2s-shell-v1";
const SHELL = ["/", "/movies", "/new", "/signin", "/manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => undefined));
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((hit) => hit || fetch(event.request).catch(() => hit)),
  );
});
