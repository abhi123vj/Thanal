/*
 * F-13: lets an installed, signed-in app open and log without a connection.
 *
 * - Pages are fetched from the network first, so an online visit always gets
 *   the current version (no one is left on an old release). The last copy of
 *   each page is kept for when there is no connection.
 * - Build files under /_next/static never change once published, so they are
 *   served from the cache, and those a kept page needs are never removed.
 * - Home and the workspace (/track?id=…) are kept when the worker installs,
 *   so starting an episode works offline. One page serves every episode.
 * - Pages hold no health records: those come from Firestore's own copy on the
 *   device. Nothing under /api or /__ (sign-in) is touched.
 *
 * Change VERSION whenever this file's behaviour changes: the old caches are
 * then deleted.
 */
const VERSION = 2;
const PAGES = `thanal-pages-${VERSION}`;
const ASSETS = `thanal-assets-${VERSION}`;
const START = "/home";
/** Kept with Home: Start opens the episode's workspace there (D-60). */
const TRACK = "/track";
/** After this, a kept page is shown rather than waiting longer for the network. */
const NETWORK_WAIT_MS = 4000;
const MAX_ASSETS = 400;
const ASSET = /\/_next\/static\/[^"'\\\s)<>]+/g;

self.addEventListener("install", (event) => {
  // A failure here must not stop the worker: it would then never update.
  event.waitUntil(
    Promise.all([keepPage(START), keepPage(TRACK)]).catch(() => undefined),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("thanal-") && name !== PAGES && name !== ASSETS) {
          await caches.delete(name);
        }
      }
      await self.clients.claim();
    })(),
  );
});

/** The page tells the worker what it loaded before the worker was in control. */
self.addEventListener("message", (event) => {
  const { data } = event;
  if (!data || data.type !== "keep" || event.origin !== self.location.origin) return;
  const urls = Array.isArray(data.assets) ? data.assets.filter(isAsset) : [];
  event.waitUntil(
    Promise.all([
      keepAssets(urls),
      typeof data.page === "string" && isPage(data.page) ? keepPage(data.page) : undefined,
    ]).catch(() => undefined),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!isPage(url.pathname) && !isAsset(url.pathname) && !isPublicFile(url.pathname)) return;

  if (isAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(page(event, url));
  } else {
    // Data for moving between pages in the app, and icons.
    event.respondWith(networkFirst(request));
  }
});

function isAsset(path) {
  return typeof path === "string" && path.startsWith("/_next/static/");
}
function isPublicFile(path) {
  return /^\/(manifest\.webmanifest|icon-[\w-]+\.png|apple-icon\.png|favicon\.ico)$/.test(path);
}
function isPage(path) {
  return (
    typeof path === "string" &&
    path.startsWith("/") &&
    !path.startsWith("/api/") &&
    !path.startsWith("/__/") &&
    !path.startsWith("/_next/") &&
    !/\.\w+$/.test(path)
  );
}
const isKeepable = (response) =>
  response && response.ok && response.type === "basic" && !response.redirected;

async function page(event, url) {
  const cache = await caches.open(PAGES);
  const network = fetch(event.request).then((response) => {
    // Stored in the background: the page must not wait for its files.
    if (isKeepable(response)) {
      event.waitUntil(storePage(cache, url.pathname, response.clone()).catch(() => undefined));
    }
    return response;
  });
  const kept = await cache.match(url.pathname);
  try {
    // With a kept copy, wait only so long. Without one, wait for the network.
    return kept ? await Promise.race([network, wait(NETWORK_WAIT_MS)]) : await network;
  } catch {
    if (kept) return kept;
    // A page never opened before: Home has what is needed to log.
    if (await cache.match(START)) return Response.redirect(START, 302);
    return offlinePage();
  } finally {
    network.catch(() => undefined);
  }
}

const wait = (ms) =>
  new Promise((_, reject) => setTimeout(() => reject(new Error("slow")), ms));

async function networkFirst(request) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    if (isKeepable(response)) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const kept = await cache.match(request);
    if (kept) return kept;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (isKeepable(response)) await cache.put(request, response.clone());
  return response;
}

async function keepPage(path) {
  const response = await fetch(path, { credentials: "same-origin" });
  if (!isKeepable(response)) return;
  await storePage(await caches.open(PAGES), path, response);
}

/** Keeps a page and every build file it names, so it can open offline. */
async function storePage(cache, path, response) {
  const html = await response.clone().text();
  await cache.put(path, response);
  await keepAssets([...new Set(html.match(ASSET) ?? [])]);
  await trimAssets();
}

async function keepAssets(urls) {
  const cache = await caches.open(ASSETS);
  await Promise.all(
    urls.map(async (url) => {
      if (await cache.match(url)) return;
      const response = await fetch(url).catch(() => null);
      if (isKeepable(response)) await cache.put(url, response);
    }),
  );
}

/** The oldest build files go first, but never those a kept page needs. */
async function trimAssets() {
  const assets = await caches.open(ASSETS);
  const keys = await assets.keys();
  if (keys.length <= MAX_ASSETS) return;
  const pages = await caches.open(PAGES);
  const needed = new Set();
  for (const key of await pages.keys()) {
    const response = await pages.match(key);
    const text = response ? await response.text() : "";
    for (const asset of text.match(ASSET) ?? []) needed.add(asset);
  }
  let extra = keys.length - MAX_ASSETS;
  for (const key of keys) {
    if (extra <= 0) break;
    if (needed.has(new URL(key.url).pathname)) continue;
    await assets.delete(key);
    extra -= 1;
  }
}

function offlinePage() {
  return new Response(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width">' +
      "<title>Thanal</title><body style=\"font-family:sans-serif;padding:1rem\">" +
      "<h1>No connection</h1><p>Thanal has not been opened on this device with a " +
      "connection yet. Connect once, and it will open offline after that.</p></body></html>",
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
