#!/usr/bin/env node
'use strict';

// Run with Node.js 18+: node tests/service-worker.cjs
// Uses an in-memory browser API fixture; never connects to the network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app/sw.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'app/index.html'), 'utf8');
const origin = 'https://joaobranquinho81.github.io';

class MemoryCache {
  constructor(base) { this.base = base; this.entries = new Map(); }
  key(request) { return new URL(typeof request === 'string' ? request : request.url, this.base).href; }
  async put(request, response) { this.entries.set(this.key(request), response.clone()); }
  async match(request) { return this.entries.get(this.key(request))?.clone(); }
  async delete(request) { return this.entries.delete(this.key(request)); }
  async keys() { return [...this.entries.keys()].map(url => ({ url })); }
}

class MemoryCacheStorage {
  constructor() { this.stores = new Map(); }
  async keys() { return [...this.stores.keys()]; }
  async delete(name) { return this.stores.delete(name); }
  async open(name, base = origin + '/') {
    if (!this.stores.has(name)) this.stores.set(name, new MemoryCache(base));
    return this.stores.get(name);
  }
  async snapshot() {
    const snapshot = new Map();
    for (const [name, cache] of this.stores) {
      const entries = [];
      for (const [url, response] of cache.entries) entries.push([url, await response.clone().text()]);
      snapshot.set(name, entries);
    }
    return snapshot;
  }
}

function worker(scopePath, storage) {
  const scope = origin + scopePath;
  const listeners = new Map();
  const network = [];
  let networkReply = null;
  class ScopedRequest {
    constructor(input, options = {}) {
      this.url = new URL(typeof input === 'string' ? input : input.url, scope).href;
      this.method = options.method || input.method || 'GET';
      this.mode = options.mode || 'cors';
      this.cache = options.cache || input.cache || 'default';
    }
  }
  const context = {
    URL, setTimeout, clearTimeout, TextDecoder,
    atob: value => Buffer.from(value, 'base64').toString('binary'),
    Request: ScopedRequest,
    location: { origin },
    caches: {
      keys: () => storage.keys(),
      delete: name => storage.delete(name),
      open: name => storage.open(name, scope),
    },
    self: {
      registration: { scope },
      addEventListener: (name, handler) => listeners.set(name, handler),
      skipWaiting: async () => {},
      clients: { claim: async () => {} },
    },
    fetch: async request => {
      const url = new URL(typeof request === 'string' ? request : request.url, scope);
      network.push(url.href);
      if (networkReply) return networkReply(url, request);
      return new Response(url.pathname === scopePath ? '<!doctype html><title>Fixture album</title>' : 'fixture asset', {
        headers: { 'Content-Type': url.pathname === scopePath ? 'text/html' : 'application/javascript' },
      });
    },
  };
  vm.runInNewContext(source, context, { filename: 'app/sw.js' });
  return {
    network,
    setNetwork(reply) { networkReply = reply; },
    async lifecycle(name) {
      const pending = [];
      assert(listeners.has(name), `Missing ${name} handler`);
      listeners.get(name)({ waitUntil: promise => pending.push(promise) });
      await Promise.all(pending);
    },
    async response(url, options = {}) {
      const pending = [];
      let intercepted = false;
      let response;
      listeners.get('fetch')({
        request: new ScopedRequest(url, options),
        waitUntil: promise => pending.push(promise),
        respondWith: promise => { intercepted = true; response = promise; },
      });
      const value = intercepted ? await response : undefined;
      await Promise.all(pending);
      return { intercepted, response: value };
    },
    async fetch(url, options) { return (await this.response(url, options)).intercepted; },
  };
}

// Synthetic marker bytes exercise the transport contract; this suite does not decode a photograph.
const JPEG = Buffer.from([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1, 255, 217]).toString("base64");
function bundle(section = "POR") {
  const codes = section === "FWC" ? ["00", ...Array.from({ length: 19 }, (_, i) => "FWC " + (i + 1))] : Array.from({ length: 20 }, (_, i) => section + " " + (i + 1));
  return { schema: "wc26.front-bundle/1", collection: "mundial26", version: "2026-12-31", section, images: Object.fromEntries(codes.map(code => [code, JPEG])) };
}
function jsonResponse(data, options = {}) { return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json", ...options.headers }, status: options.status || 200 }); }

async function main() {
  let scripts = 0;
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/.test(match[1])) continue;
    new vm.Script(match[2], { filename: `app/index.html inline script ${++scripts}` });
  }
  assert(scripts > 0, 'No inline application script found');
  new vm.Script(source, { filename: 'app/sw.js' });
  console.log('PASS application and service-worker JavaScript parse');

  const storage = new MemoryCacheStorage();
  for (const name of ['seatvision-cache-v1', 'replydesk-cache-v7', 'idolos-shell-20261230-v3']) {
    const cache = await storage.open(name);
    await cache.put('/unrelated-fixture', new Response(`Keep ${name}`));
  }

  // Install independent copies on the same origin. A copy must not erase the
  // earlier copy, its reader cache, or unrelated project/offline data.
  for (const scope of ['/idolos-album/app/', '/other-project/app/', '/']) {
    const before = await storage.snapshot();
    const app = worker(scope, storage);
    await app.lifecycle('install');
    const installed = await storage.snapshot();
    await app.lifecycle('activate');
    assert(await app.fetch(origin + scope + 'vendor/tesseract/worker.min.js'), 'Reader request should be handled');
    const after = await storage.snapshot();
    for (const [name, entries] of before) {
      assert(after.has(name), `${scope} deleted another cache: ${name}`);
      assert.deepEqual(after.get(name), entries, `${scope} changed another cache: ${name}`);
    }
    for (const [name, entries] of installed) {
      assert.deepEqual(after.get(name), entries, `Activation lost installed content: ${name}`);
    }
    assert(after.size > before.size, `${scope} reused another app's cache names`);

    // A second activation must preserve this installation's current caches too.
    await app.lifecycle('activate');
    assert.deepEqual(await storage.snapshot(), after, 'Reactivation changed current caches');
    console.log(`PASS ${scope}: existing caches and their contents survive installation and reactivation`);

    const networkBefore = app.network.length;
    for (const [url, options] of [
      ['https://example.org/external.js', {}],
      [origin + '/v1/album/fixture', {}],
      [origin + scope + 'fixture', { method: 'POST' }],
    ]) {
      assert.equal(await app.fetch(url, options), false, `Worker intercepted excluded request: ${url}`);
    }
    assert.equal(app.network.length, networkBefore, 'Excluded requests triggered worker network activity');
    assert.deepEqual(await storage.snapshot(), after, 'Excluded requests changed cache storage');
    console.log(`PASS ${scope}: external-origin, API and non-GET requests are left to the browser`);
  }

  const scope = '/idolos-album/app/';
  // The library: lists and directory pages are ready offline from the first installation, and always asked from the network first.
  {
    const lists = [...source.match(/const LIBRARY = (\[[^\]]*\])/)[1].matchAll(/"([^"]+)"/g)].map(m => m[1]);
    assert(lists.includes('diretorio/indice.json') && lists.some(f => /^diretorio\/pagina-1-[a-f0-9]{12}\.json$/.test(f)) && lists.some(f => /^catalogos\/cat_[a-z0-9]+\.json$/.test(f)));
    for (const file of lists) assert(fs.existsSync(path.join(root, 'app', file)), `Listed for offline use but missing: ${file}`);
    const libraryStorage = new MemoryCacheStorage(), library = worker(scope, libraryStorage), file = origin + scope + lists.find(f => f.startsWith('catalogos/'));
    const answer = revision => address => address.pathname === scope ? new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } }) : jsonResponse({ revision });
    library.setNetwork(answer(1)); await library.lifecycle('install'); await library.lifecycle('activate');
    library.setNetwork(answer(2));
    assert.deepEqual(await (await library.response(file)).response.json(), { revision: 2 }, 'An old list was shown while the network had a new one');
    library.setNetwork(() => { throw new Error('offline'); });
    assert.deepEqual(await (await library.response(file)).response.json(), { revision: 2 }, 'The last good list was lost offline');
    library.setNetwork(() => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } }));
    assert.deepEqual(await (await library.response(file)).response.json(), { revision: 2 }, 'A page replaced a good list');
    library.setNetwork(() => jsonResponse({ error: 1 }, { status: 503 }));
    assert.deepEqual(await (await library.response(file)).response.json(), { revision: 2 }, 'A failing server replaced a good list');
    console.log('PASS library: lists are ready offline, fresh online, and a failure keeps the last good copy');
  }
  // Photographs of imported albums: only in copies that have them, one section at a time, kept between releases.
  {
    const store = new MemoryCacheStorage(), pictures = worker(scope, store), name = 'idolos:' + scope + ':catalogue-fronts-v1';
    const address = (section, version = '2027-01-01') => origin + scope + 'assets/catalogos/cat_invented1/' + version + '/' + section + '.json';
    const pack = (section, version = '2027-01-01') => ({ schema: 'catalogue.front-bundle/1', collection: 'cat_invented1', version, section, images: { 'P 1': JPEG } });
    await pictures.lifecycle('install'); await pictures.lifecycle('activate');
    assert(pictures.network.every(path => !path.includes('/assets/catalogos/')), 'Install downloaded photographs nobody asked for');
    pictures.setNetwork(() => jsonResponse(pack('base')));
    await pictures.response(address('base'));
    pictures.setNetwork(() => { throw new Error('offline'); });
    assert.deepEqual(await (await pictures.response(address('base'))).response.json(), pack('base'));
    await pictures.lifecycle('activate');
    assert.deepEqual((await (await store.open(name)).keys()).map(key => key.url), [address('base')]);
    for (const wrong of [{ ...pack('extra'), section: 'base' }, { ...pack('extra'), collection: 'cat_another1' }, { ...pack('extra'), version: '2020-01-01' }, { ...pack('extra'), images: { 'P 1': 'not a picture' } }, { ...pack('extra'), images: [] }, { ...pack('extra'), schema: 'x' }]) {
      pictures.setNetwork(() => jsonResponse(wrong)); await pictures.response(address('extra'));
      assert.equal((await (await store.open(name)).keys()).length, 1, 'A wrong picture pack was kept: ' + JSON.stringify(wrong).slice(0, 160));
    }
    pictures.setNetwork(() => jsonResponse(pack('base', '2027-02-01')));
    await pictures.response(address('base', '2027-02-01'));
    assert.deepEqual((await (await store.open(name)).keys()).map(key => key.url), [address('base', '2027-02-01')], 'The pack of the earlier version was not replaced');
    assert.equal(await pictures.fetch(origin + scope + 'assets/catalogos/cat_invented1/base.json'), false, 'An invalid picture address was handled');
    console.log('PASS imported albums: photographs are kept by section and version, and wrong packs are never kept');
  }
  const url = section => origin + scope + 'assets/wc26-bundles/' + section + '.json';
  const cacheName = 'idolos:' + scope + ':world-fronts-20261231-v1';
  const worldStorage = new MemoryCacheStorage(), app = worker(scope, worldStorage);
  await app.lifecycle('install');
  await app.lifecycle('activate');
  assert(app.network.every(path => !path.includes('/wc26-bundles/')), 'Install downloaded optional picture packs');
  app.setNetwork(address => jsonResponse(bundle(address.pathname.endsWith('FWC.json') ? 'FWC' : 'POR')));
  let result = await app.response(url('POR'));
  assert(result.intercepted);
  assert.deepEqual(await result.response.json(), bundle('POR'));
  const worldCache = await worldStorage.open(cacheName);
  assert.deepEqual((await worldCache.keys()).map(key => key.url), [url('POR')]);
  const requests = app.network.length;
  app.setNetwork(() => { throw new Error('offline'); });
  result = await app.response(url('POR'));
  assert.deepEqual(await result.response.json(), bundle('POR'));
  assert.equal(app.network.length, requests, 'Cached section made an offline network request');
  await assert.rejects(app.response(url('BRA')), /offline/, 'Unvisited section was falsely reported as available offline');
  assert.deepEqual((await worldCache.keys()).map(key => key.url), [url('POR')]);
  console.log('PASS World Cup: only requested sections are cached and visited sections work offline');

  const ownOld = await worldStorage.open('idolos:' + scope + ':shell-older');
  await ownOld.put('./', new Response('old page'));
  const pictureCache = await worldStorage.open('idolos:' + scope + ':fronts-20261230-v2', origin + scope);
  await pictureCache.put('assets/idolos-fronts/1.jpg', new Response('old picture', { headers: { 'Content-Type': 'image/jpeg' } }));
  const otherWorld = await worldStorage.open('idolos:/different/:world-fronts-20261231-v1');
  await otherWorld.put('/different/assets/wc26-bundles/POR.json', jsonResponse(bundle()));
  const saved = await worldStorage.snapshot();
  await app.lifecycle('activate');
  const activated = await worldStorage.snapshot();
  assert(!activated.has('idolos:' + scope + ':shell-older'));
  for (const name of [cacheName, 'idolos:' + scope + ':fronts-20261230-v2', 'idolos:/different/:world-fronts-20261231-v1']) assert.deepEqual(activated.get(name), saved.get(name));
  console.log('PASS World Cup: shell cleanup preserves World Cup, Ídolos and other-project pictures');

  let invalidCases = 0;
  const invalid = [
    () => new Response('<html>missing</html>', { headers: { 'Content-Type': 'text/html' } }),
    () => new Response('not json', { headers: { 'Content-Type': 'application/json' } }),
    () => jsonResponse(bundle(), { status: 404 }),
    () => jsonResponse({ ...bundle(), collection: 'idolos' }),
    () => jsonResponse({ ...bundle(), version: 'unverified' }),
    () => jsonResponse({ ...bundle(), section: 'BRA' }),
    () => { const data = bundle(); delete data.images['POR 20']; return jsonResponse(data); },
    () => { const data = bundle(); data.images['POR20'] = data.images['POR 20']; delete data.images['POR 20']; return jsonResponse(data); },
    () => { const data = bundle(); data.images['POR 21'] = JPEG; return jsonResponse(data); },
    () => { const data = bundle(); data.images['POR 1'] = 'data:image/jpeg;base64,' + JPEG; return jsonResponse(data); },
    () => { const data = bundle(); data.images['POR 1'] = JPEG.replace('/9k=', 'AAAA'); return jsonResponse(data); },
    () => { const data = bundle(); data.images['POR 1'] = '/9j/' + 'A'.repeat(262144); return jsonResponse(data); },
    () => jsonResponse(bundle(), { headers: { 'Content-Length': String(4 * 1024 * 1024 + 1) } }),
    () => new Response(' '.repeat(4 * 1024 * 1024 + 1), { headers: { 'Content-Type': 'application/json' } }),
  ];
  for (const reply of invalid) {
    await worldCache.delete(url('POR'));
    app.setNetwork(reply);
    await app.response(url('POR'));
    assert.equal(await worldCache.match(url('POR')), undefined, 'Invalid bundle entered World Cup cache');
    invalidCases++;
  }
  console.log(`PASS World Cup: ${invalidCases} malformed, wrong-code, HTML, missing and oversized replies are not cached`);

  await worldCache.put(url('POR'), new Response('<html>old bad cache</html>', { headers: { 'Content-Type': 'text/html' } }));
  app.setNetwork(() => { throw new Error('offline'); });
  await assert.rejects(app.response(url('POR')), /offline/);
  assert.equal(await worldCache.match(url('POR')), undefined);
  app.setNetwork(() => jsonResponse(bundle()));
  await app.response(url('POR'));
  const fresh = bundle();
  fresh.images['POR 1'] = Buffer.from([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 1, 1, 0, 1, 255, 217]).toString('base64');
  app.setNetwork(() => jsonResponse(fresh));
  result = await app.response(url('POR'), { cache: 'reload' });
  assert.deepEqual(await result.response.json(), fresh);
  assert.deepEqual(await (await worldCache.match(url('POR'))).json(), fresh);
  console.log('PASS World Cup: invalid cache is evicted and an explicit reload replaces a cached bundle');

  app.setNetwork(() => jsonResponse(bundle('FWC')));
  result = await app.response(url('FWC'));
  assert.deepEqual(await result.response.json(), bundle('FWC'));
  assert(await worldCache.match(url('FWC')));
  const beforeBoundaries = await worldStorage.snapshot(), beforeNetwork = app.network.length;
  for (const address of [origin + '/different/assets/wc26-bundles/POR.json', 'https://other.example/assets/wc26-bundles/POR.json', origin + scope + 'assets/wc26-bundles/POR/extra.json', origin + scope + 'assets/wc26-bundles/por.json']) assert.equal(await app.fetch(address), false);
  assert.equal(app.network.length, beforeNetwork);
  assert.deepEqual(await worldStorage.snapshot(), beforeBoundaries);
  console.log('PASS World Cup: special code 00 is retained and unrelated or invalid paths do not enter caches');
  // Releases before v2.0 used cache names without the address. An update must keep what the phone already has.
  for (const home of ['/', '/album/']) {
    const phone = new MemoryCacheStorage(), here = origin + home;
    const fronts = await phone.open('idolos-fronts-20261230-v2', here), engine = await phone.open('idolos-reader-7', here), shell = await phone.open('idolos-shell-20261231-v8', here);
    for (const n of [1, 2, 3]) await fronts.put(here + 'assets/idolos-fronts/' + n + '.jpg', new Response('picture ' + n, { headers: { 'Content-Type': 'image/jpeg' } }));
    await engine.put(here + 'vendor/tesseract/worker.min.js', new Response('engine'));
    await shell.put(here, new Response('old page'));
    if (home !== '/') await fronts.put(origin + '/neighbour/assets/idolos-fronts/1.jpg', new Response('neighbour'));
    const updated = worker(home, phone);
    await updated.lifecycle('install');
    await updated.lifecycle('activate');
    updated.setNetwork(() => { throw new Error('offline'); });
    for (const n of [1, 2, 3]) assert.equal(await (await updated.response(here + 'assets/idolos-fronts/' + n + '.jpg')).response.text(), 'picture ' + n, 'A picture already on the phone was lost by the update');
    assert.equal(await (await updated.response(here + 'vendor/tesseract/worker.min.js')).response.text(), 'engine');
    const names = await phone.keys();
    assert(!names.includes('idolos-shell-20261231-v8') && !names.includes('idolos-reader-7'), 'The old copies still take up space');
    if (home === '/') assert(!names.includes('idolos-fronts-20261230-v2'));
    else assert.deepEqual((await phone.snapshot()).get('idolos-fronts-20261230-v2'), [[origin + '/neighbour/assets/idolos-fronts/1.jpg', 'neighbour']], 'Pictures of another address were touched');
  }
  console.log('PASS update from the first releases: pictures and reader already on the phone stay, old copies go, other addresses untouched');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
