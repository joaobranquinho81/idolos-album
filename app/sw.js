// Offline helper of the album.
//  - three caches: the page and small own files (CACHE, renamed on every release), the card pictures (FRONTS) and
//    the reader engine (READER); a new release no longer empties the pictures or the 8 MB reader files;
//  - the album page: network first, but (a) only the album address itself is ever stored or used as the offline copy,
//    (b) only a good HTML answer is stored, (c) a 5xx answer or a network that takes more than 2.5 s falls back to
//    the copy on the phone;
//  - own small files (libraries, manifest, icons): shown from the cache at once and checked again in the background,
//    so a changed file arrives without having to remember to rename a cache; an HTML answer is never stored as a file.
// GitHub Pages projects share an origin. Cache names and cleanup belong only to this app's scope.
const CACHE_PREFIX = "idolos:" + new URL(self.registration.scope).pathname + ":";
const CACHE = CACHE_PREFIX + "shell-20261231-v7-pr";
const FRONTS = CACHE_PREFIX + "fronts-20261230-v2";   // kept between shell releases
const READER = CACHE_PREFIX + "reader-7";
const CORE = ["catalogue-template.json", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "lib/LICENSES/jsQR-Apache-2.0.txt", "lib/jsQR.js", "lib/qrcode.js", "manifest.webmanifest", "reader/reader.js"];
const SLOW_MS = 2500;
const type = (r) => ((r && r.headers.get("Content-Type")) || "").trim();
const isHtml = (r) => /^text\/html/i.test(type(r));
const isImage = (r) => r && r.ok && /^image\//i.test(type(r));
const goodFile = (r) => r && r.ok && !isHtml(r);
const SHELL_PATH = new URL("./", self.registration.scope).pathname;

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const page = await fetch(new Request("./", { cache: "reload" }));
    if (!page.ok || !isHtml(page)) throw new Error("page not available");
    await c.put("./", page);
    // Small files: a missing one must not stop the album from working offline; it is fetched again when needed.
    await Promise.all(CORE.map(async (f) => { try { const r = await fetch(new Request(f, { cache: "reload" })); if (goodFile(r)) await c.put(f, r); } catch (x) {} }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(CACHE_PREFIX) && ![CACHE, FRONTS, READER].includes(k)) await caches.delete(k);
    // Keep only card-picture paths in this app's picture cache.
    const fronts = await caches.open(FRONTS);
    for (const q of await fronts.keys()) if (!new URL(q.url).pathname.includes("/assets/idolos-fronts/")) await fronts.delete(q);
    await self.clients.claim();
  })());
});

async function albumPage(e) {
  const cache = await caches.open(CACHE);
  const copy = await cache.match("./");
  const net = fetch(e.request).then(async (r) => {
    if (r.ok && isHtml(r)) { await cache.put("./", r.clone()); return r; }
    return r.status >= 500 && copy ? copy.clone() : r;
  });
  e.waitUntil(net.catch(() => {}));
  if (!copy) return net;
  return Promise.race([net.catch(() => copy.clone()), new Promise((ok) => setTimeout(() => ok(copy.clone()), SLOW_MS))]);
}
async function picture(request) {
  const cache = await caches.open(FRONTS).catch(() => null);
  if (cache) {
    const hit = await cache.match(request).catch(() => null);
    if (isImage(hit)) return hit;
    if (hit) await cache.delete(request).catch(() => {});
  }
  const response = await fetch(request);
  if (cache && isImage(response)) cache.put(request, response.clone()).catch(() => {});
  return response;
}
async function readerFile(request) {
  const cache = await caches.open(READER);
  const hit = await cache.match(request);
  if (hit) return hit;
  const r = await fetch(request);
  if (goodFile(r)) cache.put(request, r.clone()).catch(() => {});
  return r;
}
async function ownFile(e) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(e.request);
  const fresh = fetch(new Request(e.request.url, { cache: "no-cache" })).then((r) => { if (goodFile(r)) return cache.put(e.request, r.clone()).then(() => r); return r; });
  if (!hit) return fresh;
  e.waitUntil(fresh.catch(() => {}));
  return hit;
}
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/v1/")) return;
  if (e.request.mode === "navigate") { if (u.pathname === SHELL_PATH) e.respondWith(albumPage(e)); return; }
  if (u.pathname.includes("/assets/idolos-fronts/")) { e.respondWith(picture(e.request)); return; }
  if (u.pathname.includes("/vendor/tesseract/")) { e.respondWith(readerFile(e.request)); return; }
  e.respondWith(ownFile(e));
});
