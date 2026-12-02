// BLECA AI service worker: makes repeat visits fast on slow connections and shows a
// helpful page when offline. Only this site's own files are cached; API responses
// (which hold personal data) are never stored, so nothing private stays on a shared phone.
const VERSION = "bleca-v2";
const STATIC_CACHE = `${VERSION}-static`;
const PAGE_CACHE = `${VERSION}-pages`;
const OFFLINE_URL = "/offline";
const MAX_PAGES = 30;

// Cache the offline page together with every script and stylesheet it needs, so it can
// start up with no connection at all. Asset paths are read from its HTML, including the
// page chunks Next.js lists in its inline data ("static/chunks/...").
async function precacheOfflinePage() {
  const response = await fetch(OFFLINE_URL, { cache: "reload" });
  if (!response.ok) return;
  const html = await response.clone().text();
  await (await caches.open(PAGE_CACHE)).put(OFFLINE_URL, response);
  const assets = new Set();
  for (const m of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) assets.add(m[1]);
  for (const m of html.matchAll(/static\/(?:chunks|css)\/[A-Za-z0-9_\-./\[\]]+?\.(?:js|css)/g)) assets.add(`/_next/${m[0]}`);
  // One missing file must not stop the service worker installing.
  const cache = await caches.open(STATIC_CACHE);
  await Promise.all([...assets].map((url) => cache.add(url).catch(() => {})));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheOfflinePage().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((k) => cache.delete(k)));
}

// Built files have content hashes in their names, so a cached copy never goes stale.
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(STATIC_CACHE)).put(request, response.clone());
  return response;
}

// Pages: always try the network for the latest version; fall back to the last copy,
// then to the offline page. Pages are shells with no personal data in them.
async function networkFirstPage(request) {
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected && response.type === "basic") {
      const cache = await caches.open(PAGE_CACHE);
      await cache.put(request, response.clone());
      trim(PAGE_CACHE, MAX_PAGES);
    }
    return response;
  } catch {
    return (await caches.match(request)) || (await caches.match(OFFLINE_URL)) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // API and Supabase: straight to the network
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  }
});
