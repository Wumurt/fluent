const CACHE_PREFIX = "more-fluent-";
const CACHE_NAME = CACHE_PREFIX + "1.0.0";
const scope = self.registration.scope;
const entry = new URL("index.html", scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) =>
    cache.add(new Request(entry, { cache: "reload" })),
  ));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate" || event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  if (url.href !== scope && url.href !== entry) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    return await cache.match(entry) ?? fetch(event.request);
  })());
});
