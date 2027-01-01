// Offline helper of the album.
//  - separate caches: the page and small own files (CACHE, renamed on every release), Ídolos pictures (FRONTS),
//    optional World Cup image bundles (WORLD_FRONTS) and the reader engine (READER); shell updates keep these assets;
//  - the album page: network first, but (a) only the album address itself is ever stored or used as the offline copy,
//    (b) only a good HTML answer is stored, (c) a 5xx answer or a network that takes more than 2.5 s falls back to
//    the copy on the phone;
//  - the library of collections (LIBRARY): network first, so a corrected list is never hidden by an old copy, and the last good
//    copy when there is no network or the answer is not a list;
//  - own small files (libraries, manifest, icons): shown from the cache at once and checked again in the background,
//    so a changed file arrives without having to remember to rename a cache; an HTML answer is never stored as a file.
// GitHub Pages projects share an origin. Cache names and cleanup belong only to this app's scope.
const CACHE_PREFIX = "idolos:" + new URL(self.registration.scope).pathname + ":";
const CACHE = CACHE_PREFIX + "shell-20270101-v19";
const FRONTS = CACHE_PREFIX + "fronts-20261230-v2";   // kept between shell releases
const READER = CACHE_PREFIX + "reader-7";
const WORLD_FRONTS = CACHE_PREFIX + "world-fronts-20261231-v1";
const WORLD_PATH = new URL("assets/wc26-bundles/", self.registration.scope).pathname;
const CATALOGUE_FRONTS = CACHE_PREFIX + "catalogue-fronts-v1";   // photographs of imported albums, only in copies that have them
const CATALOGUE_PATH = new URL("assets/catalogos/", self.registration.scope).pathname;
const WORLD_BUNDLE_LIMIT = 4 * 1024 * 1024, WORLD_IMAGE_LIMIT = 262144;
const CORE = ["catalogue-template.json", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "lib/LICENSES/jsQR-Apache-2.0.txt", "lib/jsQR.js", "lib/qrcode.js", "manifest.webmanifest", "reader/reader.js"];
const LIBRARY = ["catalogos/cat_paniniballers26.json", "catalogos/cat_paninibluey26.json", "catalogos/cat_paninidbdaima.json", "catalogos/cat_paninidoomsday.json", "catalogos/cat_paniniefl2627gb.json", "catalogos/cat_paninieflcards2526.json", "catalogos/cat_paninififa365a2026.json", "catalogos/cat_paninififa365a2027.json", "catalogos/cat_paninififa365s2026.json", "catalogos/cat_paninififa365s2027.json", "catalogos/cat_paninifutebol2324pt.json", "catalogos/cat_paninifutebol2425pt.json", "catalogos/cat_paninifutebol2526pt.json", "catalogos/cat_paninifwc26axl.json", "catalogos/cat_paninihawkins.json", "catalogos/cat_paninihkfuntogether.json", "catalogos/cat_paninihkphotoalbum.json", "catalogos/cat_paninihpalways.json", "catalogos/cat_paniniidolos2526pt.json", "catalogos/cat_paniniinsideout2.json", "catalogos/cat_paninilionesses25.json", "catalogos/cat_paninionepiece26.json", "catalogos/cat_paninipawsearch.json", "catalogos/cat_paninistitchangel26.json", "catalogos/cat_paninistitchgood.json", "catalogos/cat_paninistitchworlds.json", "catalogos/cat_paninitoystory5.json", "catalogos/cat_paniniwsl2425gb.json", "catalogos/cat_paniniwsl2526gb.json", "catalogos/cat_paniniwsl2627gb.json", "catalogos/cat_paninizootropolis2.json", "catalogos/cat_toppsma2526.json", "catalogos/cat_toppsma2627.json", "catalogos/cat_toppsmax2526.json", "catalogos/cat_toppspl2627gb.json", "catalogos/cat_toppsturbo26.json", "catalogos/cat_toppsweuro2025gb.json", "diretorio/indice.json", "diretorio/pagina-1-4a87a8bd1123.json", "diretorio/pagina-2-b12c8a6e6b22.json"];                        // filled in by construir.py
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
    await Promise.all([...CORE, ...LIBRARY].map(async (f) => { try { const r = await fetch(new Request(f, { cache: "reload" })); if (goodFile(r)) await c.put(f, r); } catch (x) {} }));
    await self.skipWaiting();
  })());
});
// The first releases used cache names without the address. What they kept for this address moves to the new names, so
// pictures already on the phone are not downloaded again. Anything that belongs to another address is left alone.
async function adoptOldCaches() {
  const mine = self.registration.scope, names = await caches.keys();
  for (const [old, name, folder] of [["idolos-fronts-20261230-v2", FRONTS, "assets/idolos-fronts/"], ["idolos-reader-7", READER, "vendor/tesseract/"]]) {
    if (!names.includes(old)) continue;
    const from = await caches.open(old), to = await caches.open(name);
    for (const q of await from.keys()) {
      if (!q.url.startsWith(mine)) continue;
      if (q.url.startsWith(new URL(folder, mine).href) && !(await to.match(q.url))) await to.put(q.url, await from.match(q.url));
      await from.delete(q.url);                            // one at a time: never two copies of everything
    }
    if (!(await from.keys()).length) await caches.delete(old);
  }
  for (const old of names) if (old.startsWith("idolos-shell-") && await (await caches.open(old)).match(mine)) await caches.delete(old);
}
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    try { await adoptOldCaches(); } catch (x) {}           // no space: the old copies stay where they are
    for (const k of await caches.keys()) if (k.startsWith(CACHE_PREFIX) && ![CACHE, FRONTS, WORLD_FRONTS, CATALOGUE_FRONTS, READER].includes(k)) await caches.delete(k);
    // Keep only card-picture paths in this app's picture cache.
    const fronts = await caches.open(FRONTS);
    for (const q of await fronts.keys()) if (!new URL(q.url).pathname.includes("/assets/idolos-fronts/")) await fronts.delete(q);
    // The optional World Cup cache holds requested bundles only, never the whole catalogue.
    const world = await caches.open(WORLD_FRONTS);
    for (const q of await world.keys()) if (!worldSection(new URL(q.url))) await world.delete(q);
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
// Only the app's local bundle directory is eligible. The page checks the section against its own catalogue.
function worldSection(url) {
  if (url.origin !== location.origin || !url.pathname.startsWith(WORLD_PATH)) return "";
  return /^([A-Z]{3})\.json$/.exec(url.pathname.slice(WORLD_PATH.length))?.[1] || "";
}
const goodPicture = (bytes) => typeof bytes === "string" && bytes.length > 16 && bytes.length <= WORLD_IMAGE_LIMIT &&
  bytes.length % 4 === 0 && bytes.startsWith("/9j/") && /^[A-Za-z0-9+/]+={0,2}$/.test(bytes) && atob(bytes.slice(-8)).endsWith("\xff\xd9");
// The pictures of a section, read up to a limit, or null.
async function bundleOf(response) {
  if (!response?.ok || !/^application\/(?:[\w.-]+\+)?json(?:\s*;|$)/i.test(type(response))) return null;
  if (Number(response.headers.get("Content-Length")) > WORLD_BUNDLE_LIMIT) return null;
  let reader;
  try {
    reader = response.clone().body?.getReader();
    if (!reader) return null;
    const decoder = new TextDecoder();
    let size = 0, text = "";
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > WORLD_BUNDLE_LIMIT) { reader.cancel().catch(() => {}); return null; }
      text += decoder.decode(part.value, { stream: true });
    }
    text += decoder.decode();
    const data = JSON.parse(text);
    return data && data.images && typeof data.images === "object" && !Array.isArray(data.images) ? data : null;
  } catch (error) { return null; }
  finally { reader?.releaseLock(); }
}
async function validWorldBundle(response, section) {
  const data = await bundleOf(response);
  if (!data || data.schema !== "wc26.front-bundle/1" || data.collection !== "mundial26" ||
      data.version !== "2026-12-31" || data.section !== section || Object.keys(data.images).length !== 20) return false;
  const codes = section === "FWC" ? ["00", ...Array.from({ length: 19 }, (_, i) => "FWC " + (i + 1))] :
    Array.from({ length: 20 }, (_, i) => section + " " + (i + 1));
  return codes.every((code) => Object.hasOwn(data.images, code) && goodPicture(data.images[code]));
}
// assets/catalogos/<album>/<version>/<section>.json. The page checks the codes against its own list.
function cataloguePack(url) {
  const m = url.origin === location.origin && url.pathname.startsWith(CATALOGUE_PATH) &&
    /^(cat_[a-z0-9]{6,48})\/([0-9-]{8,20})\/([a-z][a-z0-9_-]{0,39})\.json$/.exec(url.pathname.slice(CATALOGUE_PATH.length));
  return m ? { collection: m[1], version: m[2], section: m[3] } : null;
}
async function validCataloguePack(response, pack) {
  const data = await bundleOf(response);
  return !!data && data.schema === "catalogue.front-bundle/1" && Object.keys(pack).every((key) => data[key] === pack[key]) && Object.values(data.images).every(goodPicture);
}
async function dropOlderPacks(cache, pack) {
  const album = new URL(pack.collection + "/", new URL(CATALOGUE_PATH, location.origin)).href;
  for (const q of await cache.keys()) if (q.url.startsWith(album) && !q.url.startsWith(album + pack.version + "/")) await cache.delete(q.url);
}
async function pictureBundle(request, name, valid, kept = async () => {}) {
  const cache = await caches.open(name).catch(() => null);
  if (cache && request.cache !== "reload") {
    const hit = await cache.match(request).catch(() => null);
    if (hit && await valid(hit)) return hit;
    if (hit) await cache.delete(request).catch(() => {});
  }
  const response = await fetch(request);
  if (cache && await valid(response)) await cache.put(request, response.clone()).then(() => kept(cache)).catch(() => {});
  return response;
}
async function libraryFile(e) {
  const cache = await caches.open(CACHE), copy = await cache.match(e.request);
  const isList = (r) => r.ok && /json/i.test(type(r));
  const net = fetch(new Request(e.request.url, { cache: "no-cache" })).then(async (r) => {
    if (isList(r)) { await cache.put(e.request, r.clone()); return r; }
    return copy ? copy.clone() : r;
  });
  e.waitUntil(net.catch(() => {}));
  if (!copy) return net;
  return Promise.race([net.catch(() => copy.clone()), new Promise((ok) => setTimeout(() => ok(copy.clone()), SLOW_MS))]);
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
  if (!u.pathname.startsWith(SHELL_PATH)) return;
  if (u.pathname.startsWith(SHELL_PATH + "feeds/")) return;   // news: straight from the network; the page checks it and keeps the last good one
  const world = worldSection(u);
  if (world) { e.respondWith(pictureBundle(e.request, WORLD_FRONTS, (r) => validWorldBundle(r, world))); return; }
  const pack = cataloguePack(u);
  if (pack) { e.respondWith(pictureBundle(e.request, CATALOGUE_FRONTS, (r) => validCataloguePack(r, pack), (cache) => dropOlderPacks(cache, pack))); return; }
  // Invalid paths in the image bundle directory must not enter the general file cache.
  if (u.pathname.startsWith(WORLD_PATH) || u.pathname.startsWith(CATALOGUE_PATH)) return;
  if (e.request.mode === "navigate") { if (u.pathname === SHELL_PATH) e.respondWith(albumPage(e)); return; }
  if (u.pathname.includes("/assets/idolos-fronts/")) { e.respondWith(picture(e.request)); return; }
  if (u.pathname.includes("/vendor/tesseract/")) { e.respondWith(readerFile(e.request)); return; }
  if (["diretorio/", "catalogos/"].some((folder) => u.pathname.startsWith(SHELL_PATH + folder))) { e.respondWith(libraryFile(e)); return; }
  e.respondWith(ownFile(e));
});
