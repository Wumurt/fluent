const CACHE_PREFIX = "fluent-";
const CACHE_NAME = CACHE_PREFIX + "1.2.0";
const scope = self.registration.scope;
const entry = new URL("index.html", scope).href;
const grammar = new URL("grammar.js", scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) =>
    cache.addAll([entry, grammar].map((url) => new Request(url, { cache: "reload" }))),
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
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  const isEntry = event.request.mode === "navigate" && (url.href === scope || url.href === entry);
  if (!isEntry && url.href !== grammar) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    return await cache.match(isEntry ? entry : grammar) ?? fetch(event.request);
  })());
});
