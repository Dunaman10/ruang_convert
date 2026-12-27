// Offline support. Models are cached by Transformers.js itself (Cache Storage),
// so this only covers the app shell and the WASM runtimes.
const CACHE = "ruang-convert-v2";
const PAGES = ["/id", "/en", "/id/about", "/en/about"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PAGES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith("ruang-convert-") && key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function fetchAndStore(request) {
  const response = await fetch(request);
  if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const runtimeCdn = url.hostname === "cdn.jsdelivr.net";
  if (url.origin !== location.origin && !runtimeCdn) return;

  // Content-hashed or versioned files never change: serve from cache first.
  if (runtimeCdn || url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/ffmpeg/")) {
    event.respondWith(caches.match(request).then((hit) => hit ?? fetchAndStore(request)));
    return;
  }
  // Pages and everything else: network first, cache when offline.
  event.respondWith(
    fetchAndStore(request).catch(async () => {
      // "/" only redirects, so an offline start (installed app) gets the default language.
      const fallback = url.pathname === "/" ? "/id" : request;
      return (await caches.match(fallback)) ?? Response.error();
    }),
  );
});
