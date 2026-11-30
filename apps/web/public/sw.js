/* KotobaMichi service worker.
 * - Hashed build assets and icons: cache first (they never change at a URL).
 * - Exam figures: cache first in their own cache, capped at MAX_EXAM_IMAGES (oldest out first).
 * - Pages and RSC payloads: network first, cached copy when offline, then /offline.html.
 * - The API lives on another origin and is never intercepted, so account data is never cached.
 * Bump VERSION to drop every cache on the next visit.
 */
// v3 moved exam images out of the static cache, so v2 (which still holds them) is dropped.
const VERSION = "v3";
const STATIC_CACHE = `kotoba-static-${VERSION}`;
const PAGE_CACHE = `kotoba-pages-${VERSION}`;
// Exam images get their own capped cache so they cannot grow the static cache without bound.
const EXAM_CACHE = `kotoba-exams-${VERSION}`;
const CURRENT_CACHES = [STATIC_CACHE, PAGE_CACHE, EXAM_CACHE];
const OFFLINE_URL = "/offline.html";
const MAX_PAGES = 60;
const MAX_EXAM_IMAGES = 300;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, "/icons/icon-192.png"]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("kotoba-") && !CURRENT_CACHES.includes(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isStaticAsset(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
}

function isExamImage(url) {
  return url.pathname.startsWith("/exams/");
}

// Cache keys come back in insertion order, so the first ones are the oldest.
async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i += 1) await cache.delete(keys[i]);
}

/** Trimming is housekeeping: a failure must never cost the response already in hand. */
async function trimQuietly(cacheName, max) {
  try {
    await trim(cacheName, max);
  } catch {
    // The next successful put trims again.
  }
}

async function cacheFirst(request, cacheName, max) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  // Only whole responses: a 206 (range request) cannot be stored.
  if (response.ok && response.status === 200) {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
    if (max) await trimQuietly(cacheName, max);
  }
  return response;
}

async function networkFirst(request, isNavigation) {
  try {
    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      const cache = await caches.open(PAGE_CACHE);
      await cache.put(request, response.clone());
      await trimQuietly(PAGE_CACHE, MAX_PAGES);
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (isNavigation) {
      const offline = await caches.match(OFFLINE_URL);
      if (offline) return offline;
    }
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Runtime config and the worker itself must always come from the network.
  if (url.pathname === "/env.js" || url.pathname === "/sw.js") return;

  if (isExamImage(url)) {
    event.respondWith(cacheFirst(request, EXAM_CACHE, MAX_EXAM_IMAGES));
    return;
  }
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }
  const isNavigation = request.mode === "navigate";
  const isRsc = request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (isNavigation || isRsc) {
    event.respondWith(networkFirst(request, isNavigation));
  }
});
