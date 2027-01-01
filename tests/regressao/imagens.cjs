'use strict';
// Optional image-source behaviour with invented JPEG-byte fixtures. These bytes
// test mapping/transport validation; they are not player photos or browser renders.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const code = fs.readFileSync(path.resolve(__dirname, '../../src/js/07-bundles.js'), 'utf8');
const sections = ['POR', 'BRA', 'FWC'].map(id => ({ id,
  codes: id === 'FWC' ? ['00', ...Array.from({ length: 19 }, (_, i) => 'FWC ' + (i + 1))] :
    Array.from({ length: 20 }, (_, i) => id + ' ' + (i + 1)) }));
const config = { collection: 'mundial26', version: '2026-12-31', base: 'assets/wc26-bundles/' };
const jpeg = marker => Buffer.from([255, 216, 255, 224, 0, 6, 74, 70, 73, 70, marker, 255, 217]).toString('base64');
const uri = marker => 'data:image/jpeg;base64,' + jpeg(marker);
const clone = value => JSON.parse(JSON.stringify(value));
const settle = () => new Promise(resolve => setImmediate(resolve));
function bundle(id, marker = 1) {
  return { schema: 'wc26.front-bundle/1', collection: 'mundial26', version: '2026-12-31', section: id,
    images: Object.fromEntries(sections.find(s => s.id === id).codes.map((c, i) => [c, jpeg(marker + i)])) };
}
const response = (data, options = {}) => new Response(typeof data === 'string' ? data : JSON.stringify(data), {
  headers: { 'Content-Type': 'application/json; charset=utf-8', ...(options.headers || {}) }, status: options.status || 200
});
function deferred() { let resolve, reject; const promise = new Promise((ok, no) => { resolve = ok; reject = no; }); return { promise, resolve, reject }; }
function fixture(options = {}) {
  let now = 0, serial = 0, changes = 0;
  const timers = new Map(), calls = [], visible = new Set(options.visible || sections.map(s => s.id));
  const sandbox = { TextDecoder, Uint8Array, Object, Map, Promise, Error,
    get localStorage() { throw new Error('Image source must not access holdings or personal photos'); },
    get document() { throw new Error('Source must not control the album/viewer DOM'); }
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(code, context);
  const factory = vm.runInContext('createBundlePictures', context);
  const environment = {
    atob: value => Buffer.from(value, 'base64').toString('binary'), AbortController,
    setTimeout(fn, delay) { const id = ++serial; timers.set(id, { fn, at: now + delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
    fetch(url, init) {
      calls.push({ url, ...init });
      return options.fetch ? options.fetch(url, init, calls.length) :
        Promise.resolve(response(bundle(url.match(/([A-Z]+)\.json$/)[1])));
    }
  };
  const source = factory(options.config || config, options.sections || sections, () => { changes++; }, id => visible.has(id), environment);
  return { source, calls, visible, timers, environment, factory,
    get changes() { return changes; },
    async advance(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        now = next[1].at; timers.delete(next[0]); next[1].fn(); await settle();
      }
      now = end; await settle();
    }
  };
}

test('opening the source alone fetches nothing; only exact known codes can request a bundle', async () => {
  const f = fixture();
  for (const c of ['', 'POR15', 'POR 015', 'por 15', 'POR 21', 'FWC 0', '__proto__']) assert.equal(f.source.picture(c), '');
  await settle(); assert.equal(f.calls.length, 0);
  assert.equal(f.source.picture('POR 15'), ''); await settle();
  assert.deepEqual(f.calls.map(c => c.url), ['assets/wc26-bundles/POR.json']);
  assert.equal(f.calls[0].cache, 'default');
  assert.equal(f.source.picture('POR 15'), uri(15));
});

test('all twenty visible cards share one in-flight request and keep their own exact image', async () => {
  const gate = deferred(), f = fixture({ fetch: () => gate.promise });
  for (let repeat = 0; repeat < 8; repeat++) for (const c of sections[0].codes) assert.equal(f.source.picture(c), '');
  await settle(); assert.equal(f.calls.length, 1);
  gate.resolve(response(bundle('POR', 30))); await settle();
  for (let n = 1; n <= 20; n++) assert.equal(f.source.picture('POR ' + n), uri(29 + n));
  assert.equal(f.calls.length, 1); assert.equal(f.changes, 1);
});

test('00 and FWC 1–19 use their printed keys in the FWC bundle', async () => {
  const f = fixture(); f.source.picture('00'); f.source.picture('FWC 19'); await settle();
  assert.equal(f.calls[0].url, 'assets/wc26-bundles/FWC.json'); assert.equal(f.calls.length, 1);
  assert.equal(f.source.picture('00'), uri(1)); assert.equal(f.source.picture('FWC 19'), uri(20));
  assert.equal(f.source.picture('FWC 00'), ''); assert.equal(f.calls.length, 1);
});

test('a late response for a closed section stays cached without reopening or repainting it', async () => {
  const gate = deferred(), f = fixture({ fetch: () => gate.promise });
  f.source.picture('POR 1'); await settle(); f.visible.delete('POR');
  gate.resolve(response(bundle('POR'))); await settle();
  assert.equal(f.changes, 0); assert.equal(f.calls.length, 1);
  f.visible.add('POR'); assert.equal(f.source.picture('POR 1'), uri(1));
  assert.equal(f.calls.length, 1);
});

test('wrong schema, collection, version, section, membership or image type refuses the entire bundle', async t => {
  const mutations = {
    schema: d => { d.schema = 'another/1'; }, collection: d => { d.collection = 'idolos'; },
    version: d => { d.version = 'unknown'; }, section: d => { d.section = 'BRA'; },
    missing: d => { delete d.images['POR 20']; }, extra: d => { d.images['POR 21'] = jpeg(1); },
    alias: d => { d.images.POR20 = d.images['POR 20']; delete d.images['POR 20']; },
    array: d => { d.images = Object.values(d.images); },
    url: d => { d.images['POR 20'] = 'https://example.invalid/player.jpg'; },
    svg: d => { d.images['POR 20'] = 'data:image/svg+xml,<svg onload="alert(1)"/>'; }
  };
  for (const [name, mutate] of Object.entries(mutations)) await t.test(name, async () => {
    const data = bundle('POR'); mutate(data);
    const f = fixture({ fetch: () => Promise.resolve(response(data)) });
    f.source.picture('POR 1'); await settle();
    for (const c of sections[0].codes) assert.equal(f.source.picture(c), '');
    await f.advance(30000);
    assert.equal(f.calls.length, 1); assert.equal(f.changes, 0, 'no partial image map is exposed');
  });
});

test('JPEG shape, encoding and per-image size are checked before accepting any image', async t => {
  const invalid = {
    tooShort: Buffer.from([255, 216, 255, 0, 1, 2, 3, 4, 5, 6, 255, 217]).toString('base64'),
    truncated: jpeg(1).slice(0, -4),
    spaces: jpeg(1).slice(0, 4) + '    ' + jpeg(1).slice(4),
    marker: Buffer.from([255, 216, 255, 0, 1, 2, 3, 4, 5, 6, 0, 0]).toString('base64'),
    large: '/9j/' + 'A'.repeat(262144)
  };
  for (const [name, value] of Object.entries(invalid)) await t.test(name, async () => {
    const data = bundle('POR'); data.images['POR 20'] = value;
    const f = fixture({ fetch: () => Promise.resolve(response(data)) });
    f.source.picture('POR 1'); await settle(); assert.equal(f.source.picture('POR 1'), ''); assert.equal(f.changes, 0);
  });
});

test('HTML, broken JSON and oversized responses fail closed without an automatic retry loop', async t => {
  const inputs = {
    html: () => response('<html>fallback</html>', { headers: { 'Content-Type': 'text/html' } }),
    broken: () => response('{broken'),
    announcedSize: () => response(bundle('POR'), { headers: { 'Content-Length': String(4 * 1024 * 1024 + 1) } }),
    streamedSize: () => new Response(new Uint8Array(4 * 1024 * 1024 + 1), { headers: { 'Content-Type': 'application/json' } })
  };
  for (const [name, make] of Object.entries(inputs)) await t.test(name, async () => {
    const f = fixture({ fetch: () => Promise.resolve(make()) });
    f.source.picture('POR 1'); await settle(); await f.advance(30000);
    assert.equal(f.source.picture('POR 1'), ''); assert.equal(f.calls.length, 1); assert.equal(f.changes, 0);
  });
});

test('an optional missing pack does not refetch on render; an explicit recovery tries again', async () => {
  let available = false;
  const f = fixture({ fetch: () => Promise.resolve(available ? response(bundle('POR')) : response('missing', { status: 404 })) });
  f.source.picture('POR 1'); await settle();
  for (let n = 0; n < 100; n++) f.source.picture('POR 1');
  await f.advance(60000); assert.equal(f.calls.length, 1);
  available = true; f.source.retry(); f.source.picture('POR 1'); await settle();
  assert.equal(f.calls.length, 2); assert.equal(f.calls[1].cache, 'reload'); assert.equal(f.source.picture('POR 1'), uri(1));
});

test('transient failures have at most three attempts and recovery starts a new bounded cycle', async () => {
  let available = false;
  const f = fixture({ fetch: () => Promise.resolve(available ? response(bundle('POR')) : response('busy', { status: 503 })) });
  f.source.picture('POR 1'); await settle(); assert.equal(f.calls.length, 1);
  await f.advance(499); assert.equal(f.calls.length, 1);
  await f.advance(1); assert.equal(f.calls.length, 2); assert.equal(f.calls[1].cache, 'reload');
  await f.advance(1000); assert.equal(f.calls.length, 3);
  for (let n = 0; n < 100; n++) f.source.picture('POR 1');
  await f.advance(60000); assert.equal(f.calls.length, 3);
  available = true; f.source.retry(); f.source.picture('POR 1'); await settle();
  assert.equal(f.calls.length, 4); assert.equal(f.calls[3].cache, 'reload'); assert.equal(f.source.picture('POR 1'), uri(1));
});

test('a retry due while a section is closed waits for that section to be opened', async () => {
  const f = fixture({ fetch: () => Promise.resolve(response('busy', { status: 500 })) });
  f.source.picture('POR 1'); await settle(); f.visible.delete('POR');
  await f.advance(10000); assert.equal(f.calls.length, 1);
  f.visible.add('POR'); f.source.picture('POR 1'); await settle(); assert.equal(f.calls.length, 2);
});

test('synchronous network failures are bounded and do not leave a stuck in-flight request', async () => {
  const f = fixture({ fetch: () => { throw new TypeError('offline'); } });
  f.source.picture('POR 1'); await settle(); await f.advance(60000);
  assert.equal(f.calls.length, 3); assert.equal(f.source.picture('POR 1'), '');
  f.source.retry(); f.source.picture('POR 1'); await settle(); assert.equal(f.calls.length, 4);
});

test('a timed-out fetch that ignores abort cannot overwrite a successful later request', async () => {
  const first = deferred();
  const f = fixture({ fetch: (url, init, n) => n === 1 ? first.promise : Promise.resolve(response(bundle('POR', 70))) });
  f.source.picture('POR 1'); await settle(); await f.advance(15000);
  assert.equal(f.calls[0].signal.aborted, true);
  await f.advance(500); assert.equal(f.source.picture('POR 1'), uri(70));
  const changes = f.changes; first.resolve(response(bundle('POR', 1))); await settle();
  assert.equal(f.source.picture('POR 1'), uri(70)); assert.equal(f.changes, changes); assert.equal(f.calls.length, 2);
});

test('the timeout also covers a stalled response body', async () => {
  const body = deferred();
  const f = fixture({ fetch: (url, init, n) => n === 1 ? Promise.resolve({ ok: true, status: 200,
    headers: new Headers({ 'Content-Type': 'application/json' }), text: () => body.promise }) : Promise.resolve(response(bundle('POR', 50))) });
  f.source.picture('POR 1'); await settle(); await f.advance(15500);
  assert.equal(f.source.picture('POR 1'), uri(50)); assert.equal(f.calls[0].signal.aborted, true);
  body.resolve(JSON.stringify(bundle('POR', 1))); await settle(); assert.equal(f.source.picture('POR 1'), uri(50));
});

test('a decode error affects its exact image; explicit recovery bypasses cached bytes for that group', async () => {
  const f = fixture({ fetch: (url, init, n) => Promise.resolve(response(bundle('POR', n === 1 ? 1 : 50))) });
  f.source.picture('POR 1'); await settle();
  f.source.failed('POR 1', uri(99)); assert.equal(f.source.picture('POR 1'), uri(1), 'ignore a stale error from a different src');
  f.source.failed('POR 1', uri(1)); assert.equal(f.source.picture('POR 1'), '');
  assert.equal(f.source.picture('POR 2'), uri(2)); await settle(); assert.equal(f.calls.length, 1);
  f.source.retry(); f.source.picture('POR 1'); await settle();
  assert.equal(f.calls[1].cache, 'reload'); assert.equal(f.source.picture('POR 1'), uri(50));
});

test('recovery during an in-flight request neither duplicates nor replaces it', async () => {
  const gate = deferred(), f = fixture({ fetch: () => gate.promise });
  f.source.picture('POR 1'); await settle();
  f.source.retry(); f.source.retry(); f.source.picture('POR 2'); await settle();
  assert.equal(f.calls.length, 1); gate.resolve(response(bundle('POR'))); await settle();
  assert.equal(f.source.picture('POR 2'), uri(2));
});

test('separate sources keep their image and failure state independent', async () => {
  const a = fixture({ fetch: () => Promise.resolve(response('missing', { status: 404 })) }), b = fixture();
  a.source.picture('POR 1'); b.source.picture('POR 1'); await settle();
  assert.equal(a.source.picture('POR 1'), ''); assert.equal(b.source.picture('POR 1'), uri(1));
  assert.equal(a.calls.length, 1); assert.equal(b.calls.length, 1);
});

test('only configured safe same-site paths can be used, and duplicate identity maps are refused', () => {
  for (const base of ['https://example.invalid/', '//example.invalid/', '../assets/', 'assets/../', '/assets/wc26-bundles/', 'assets/?key=x/']) {
    assert.throws(() => fixture({ config: { ...config, base } }), /Invalid picture source/);
  }
  const duplicate = clone(sections); duplicate[1].codes[0] = 'POR 1';
  assert.throws(() => fixture({ sections: duplicate }), /Invalid picture code/);
  assert.throws(() => fixture({ sections: [sections[0], sections[0]] }), /Invalid picture section/);
});
