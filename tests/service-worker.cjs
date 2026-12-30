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
  class ScopedRequest {
    constructor(input, options = {}) {
      this.url = new URL(typeof input === 'string' ? input : input.url, scope).href;
      this.method = options.method || input.method || 'GET';
      this.mode = options.mode || 'cors';
    }
  }
  const context = {
    URL, setTimeout, clearTimeout,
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
      return new Response(url.pathname === scopePath ? '<!doctype html><title>Fixture album</title>' : 'fixture asset', {
        headers: { 'Content-Type': url.pathname === scopePath ? 'text/html' : 'application/javascript' },
      });
    },
  };
  vm.runInNewContext(source, context, { filename: 'app/sw.js' });
  return {
    network,
    async lifecycle(name) {
      const pending = [];
      assert(listeners.has(name), `Missing ${name} handler`);
      listeners.get(name)({ waitUntil: promise => pending.push(promise) });
      await Promise.all(pending);
    },
    async fetch(url, options = {}) {
      const pending = [];
      let intercepted = false;
      let response;
      listeners.get('fetch')({
        request: new ScopedRequest(url, options),
        waitUntil: promise => pending.push(promise),
        respondWith: promise => { intercepted = true; response = promise; },
      });
      if (intercepted) await response;
      await Promise.all(pending);
      return intercepted;
    },
  };
}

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
}

main().catch(error => { console.error(error); process.exitCode = 1; });
