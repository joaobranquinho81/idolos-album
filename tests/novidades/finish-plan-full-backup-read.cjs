'use strict';
// Exercise the real full-backup event handlers: unknown reservations must never be
// exported as an empty list, while an earlier good copy remains a recovery route.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const MOVE = 'idolos-album-moves', PROMISE = 'idolos-album-prometidas';
const WC_MOVE = 'mundial-2026-album-moves', WC_PROMISE = 'mundial-2026-album-prometidas';
const OWN = 'colecoes-minhas', CATS = 'colecoes-catalogos-v1';
const move = (id, add) => ({ id, at: '2026-12-31T12:00:00.000Z', type: 'typed', add, remove: {}, undone: false });
const catalogue = () => ({
  schemaVersion: 1, id: 'cat_backup001', revision: 1, title: 'Catálogo de teste', word: 'cromo', publisher: 'Editora inventada', season: '2026', edition: 'Exemplo', market: 'PT',
  release: { precision: 'unknown', value: null }, source: { label: 'Catálogo de teste', url: null, recordedOn: null },
  sections: [{ id: 'base', name: 'Base', kind: 'base' }, { id: 'optional', name: 'Extra', kind: 'optional' }],
  cards: [{ code: '00', section: 'base', name: 'Zero' }, { code: 'POR 15', section: 'base', name: 'Portugal' }, { code: 'AU-1', section: 'optional', name: 'Extra' }]
});

function fixture(seed = {}) {
  const values = new Map(Object.entries(seed)), nodes = new Map(), handlers = new Map();
  const files = [], urls = [], downloads = [], writes = [];
  let readFailure = null, queue = Promise.resolve(), pause = null, reloads = 0, copies = 0;
  const node = (id) => {
    if (!nodes.has(id)) nodes.set(id, {
      id, value: '', textContent: '', innerHTML: '', files: [], hidden: false, disabled: false,
      addEventListener: (event, fn) => handlers.set(id + ':' + event, fn),
      querySelector: () => node(id + '-child'), querySelectorAll: () => [],
      scrollIntoView() {}, focus() {}, click() { downloads.push({ download: this.download, href: this.href }); }
    });
    return nodes.get(id);
  };
  const localStorage = {
    get length() { return values.size; }, key: (i) => [...values.keys()][i] ?? null,
    getItem(key) { if (readFailure) readFailure(key); return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { writes.push(['set', key, String(value)]); values.set(key, String(value)); },
    removeItem(key) { writes.push(['remove', key]); values.delete(key); }
  };
  const context = vm.createContext({
    console, localStorage,
    navigator: { locks: { request(...args) {
      const fn = args[args.length - 1], gate = pause; pause = null;
      const result = queue.then(async () => { if (gate) { gate.enter(); await gate.wait; } return fn(); });
      queue = result.catch(() => {}); return result;
    } } },
    document: { getElementById: node, createElement: (tag) => node(tag + '-' + nodes.size), addEventListener: (event, fn) => handlers.set('document:' + event, fn) },
    addEventListener: (event, fn) => handlers.set('window:' + event, fn),
    setTimeout: () => 1, clearTimeout() {},
    location: { hash: '', reload() { reloads++; } },
    File: class extends File { constructor(...args) { super(...args); files.push(this); } },
    Blob, TextEncoder, TextDecoder, URLSearchParams,
    URL: Object.assign(class extends URL {}, { createObjectURL(file) { urls.push(file); return 'blob:backup-read-test'; }, revokeObjectURL() {} }),
    matchMedia: () => ({ matches: false }), copyMade: () => { copies++; }
  });
  context.window = context;
  const run = (code) => vm.runInContext(code, context);
  for (const name of ['00-base.js', '00-config.js', '01-numeros.js', '02-catalogos.js', '02-idolos.js', '02-mundial.js', '03-colecoes.js', '04-cartas-ou-cromos.js', '05-transacoes.js']) {
    run(fs.readFileSync(path.join(root, 'src/js', name), 'utf8'));
  }
  run('let VIEW = false; let state = {}; function schedulePush() {} function render() {} function setDeal() {}');
  run('const photosToCopy = async () => ({}), withPhotoLock = (fn) => fn(), bringPhotos = async () => "", settlePhotos = async () => {};');      // photographs have their own journeys (41, 42)
  for (const name of ['06-album.js', '09-prometidas.js', '17-copia-completa.js']) run(fs.readFileSync(path.join(root, 'src/js', name), 'utf8'));
  run('MOVES=readStoredMoves();applyMoves();loadPromises();canSave=true;');
  writes.length = 0;
  const event = (id, name = 'click', detail = {}) => handlers.get(id + ':' + name)?.({ target: { id }, preventDefault() {}, ...detail });
  return {
    values, node, files, urls, downloads, writes, run,
    json: (expression) => JSON.parse(run('JSON.stringify(' + expression + ')')),
    snapshot: () => Object.fromEntries(values),
    get reloads() { return reloads; }, get copies() { return copies; },
    failRead: (fn) => { readFailure = fn; },
    export: () => event('fullsave'),
    async choose(body) {
      node('fullfile').files = [{ size: Buffer.byteLength(body), text: async () => body }];
      await event('fullfile', 'change');
    },
    confirm: () => event('fullout', 'click', { target: { id: 'fullgo' } }),
    undo: () => event('fullout', 'click', { target: { id: 'fullundo' } }),
    pauseNextLock() {
      let release, enter;
      const wait = new Promise((resolve) => { release = resolve; });
      const entered = new Promise((resolve) => { enter = resolve; });
      pause = { wait, enter }; return { entered, release };
    }
  };
}

async function assertRefused(f, title = 'Mundial 2026') {
  const before = f.snapshot(), beforeWrites = f.writes.length;
  await f.export();
  assert.deepEqual(f.snapshot(), before, 'every raw storage value is preserved');
  assert.equal(f.writes.length, beforeWrites, 'refusal performs no storage writes or removals');
  assert.equal(f.files.length, 0, 'no File is constructed');
  assert.equal(f.urls.length, 0, 'no downloadable URL is created');
  assert.equal(f.downloads.length, 0); assert.equal(f.copies, 0); assert.equal(f.reloads, 0);
  const message = f.node('fullout').innerHTML;
  assert.match(message, /Não foi possível ler as cartas prometidas/);
  assert.ok(message.includes(title));
  assert.match(message, /cópia completa não foi criada/);
  assert.match(message, /repor uma cópia completa anterior/);
  assert.doesNotMatch(message, /guardado nas transferências|pode faltar espaço/);
}

test('valid export preserves all collection types, exact codes, history and promises without adding file fields', async () => {
  const def = catalogue(), own = { id: 'cbackup01', title: 'Coleção numerada', total: 3, word: 'cromo' };
  const seeded = [
    { id: 'idolos', title: 'Ídolos 2026-27', total: 314, word: 'carta', key: MOVE, pk: PROMISE, moves: [move('i', { '5': 3 })], promises: [{ who: 'Ana', code: '5', n: 1 }] },
    { id: 'mundial26', title: 'Mundial 2026', total: 980, word: 'cromo', key: WC_MOVE, pk: WC_PROMISE, moves: [move('w', { '00': 2, 'POR 15': 3 })], promises: [{ who: 'Rui', code: 'POR 15', n: 2 }] },
    { ...own, key: 'colecao-cbackup01-moves', pk: 'colecao-cbackup01-prometidas', moves: [move('n', { '2': 2 })], promises: [{ who: 'Maria', code: '2', n: 1 }] },
    { id: def.id, title: def.title, total: 3, word: def.word, key: 'colecao-cat_backup001-moves', pk: 'colecao-cat_backup001-prometidas', moves: [move('c', { '00': 2, 'POR 15': 2, 'AU-1': 3 })], promises: [{ who: 'João', code: '00', n: 1 }, { who: 'Luís', code: 'AU-1', n: 2 }], catalogue: def }
  ];
  const seed = { [OWN]: JSON.stringify([own]), [CATS]: JSON.stringify([def]), 'idolos-album-moves-share': 'PRIVATE-SHARE-KEY' };
  for (const p of seeded) { seed[p.key] = JSON.stringify(p.moves); seed[p.pk] = JSON.stringify(p.promises); }
  const f = fixture(seed), before = f.snapshot();
  await f.export();
  assert.equal(f.files.length, 1); assert.equal(f.downloads.length, 1); assert.equal(f.copies, 1);
  const text = await f.files[0].text(), body = JSON.parse(text);
  assert.deepEqual(Object.keys(body), ['format', 'version', 'at', 'collections']);
  assert.equal(body.format, 'colecoes-copia-completa'); assert.equal(body.version, 1);
  assert.match(body.at, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepEqual(body.collections, seeded.map(({ id, title, total, word, moves, promises, catalogue }) => ({
    id, title, total, word, cards: Object.values(moves[0].add).reduce((a, b) => a + b, 0), moves, promises,
    ...(catalogue && { catalogue: f.json('Catalogues.registry(localStorage.getItem(CATALOGUE_KEY))[0]') })
  })));
  assert.ok(!text.includes('PRIVATE-SHARE-KEY'));
  assert.deepEqual(f.snapshot(), before); assert.equal(f.writes.length, 0);
});

test('missing reservation keys and explicit empty arrays remain valid exports', async () => {
  for (const raw of [undefined, '[]']) {
    const seed = { [MOVE]: JSON.stringify([move('i', { '5': 1 })]), [WC_MOVE]: JSON.stringify([move('w', { 'POR 15': 1 })]) };
    if (raw !== undefined) seed[WC_PROMISE] = raw;
    const f = fixture(seed); await f.export();
    assert.equal(f.files.length, 1);
    const body = JSON.parse(await f.files[0].text());
    assert.deepEqual(body.collections.map((p) => p.promises), [[], []]);
  }
});

test('malformed, null and non-array reservations in another unopened collection stop the entire export', async () => {
  for (const raw of ['{broken', '', 'null', '{}', '"[]"', '42', 'true']) {
    const f = fixture({ [MOVE]: JSON.stringify([move('i', { '5': 2 })]), [WC_PROMISE]: raw });
    assert.equal(f.run('COL.id'), 'idolos');
    await assertRefused(f);
  }
});

test('any invalid reservation entry refuses the whole export without filtering good records', async () => {
  const good = { who: 'Rui', code: 'POR 15', n: 1 };
  for (const invalid of [null, {}, 7, [], { ...good, who: '' }, { ...good, who: ' '.repeat(3) }, { ...good, who: 'a'.repeat(31) }, { ...good, code: 'POR15' }, { ...good, code: '5' }, { ...good, n: 0 }, { ...good, n: -1 }, { ...good, n: 1.5 }, { ...good, n: '1' }, { ...good, n: 1000 }]) {
    const raw = JSON.stringify([good, invalid]);
    const f = fixture({ [MOVE]: JSON.stringify([move('i', { '5': 1 })]), [WC_MOVE]: JSON.stringify([move('w', { 'POR 15': 3 })]), [WC_PROMISE]: raw });
    await assertRefused(f);
  }
});

test('invalid reservations in numbered and imported collections are checked even without saved moves', async () => {
  const cases = [
    { title: 'Numeradas', seed: { [OWN]: JSON.stringify([{ id: 'cbackup01', title: 'Numeradas', total: 3, word: 'cromo' }]), 'colecao-cbackup01-prometidas': '[null]' } },
    { title: 'Catálogo de teste', seed: { [CATS]: JSON.stringify([catalogue()]), 'colecao-cat_backup001-prometidas': '[{"who":"Ana","code":"POR15","n":1}]' } }
  ];
  for (const c of cases) await assertRefused(fixture({ [MOVE]: JSON.stringify([move('i', { '5': 1 })]), ...c.seed }), c.title);
});

test('a storage read exception is an explicit reservation error, with no file or writes', async () => {
  for (const key of [PROMISE, WC_PROMISE]) {
    const f = fixture({ [MOVE]: JSON.stringify([move('i', { '5': 1 })]), [WC_PROMISE]: '[]' });
    f.failRead((reading) => { if (reading === key) throw new Error('blocked read'); });
    await assertRefused(f, key === PROMISE ? 'Ídolos 2026-27' : 'Mundial 2026');
  }
});

test('known unreadable reservations refuse before pending taps are settled', async () => {
  const f = fixture({ [MOVE]: JSON.stringify([move('i', { '5': 2 })]), [WC_PROMISE]: '{broken' });
  f.run('TAP["7"]=1;');
  await assertRefused(f);
  assert.deepEqual(f.json('TAP'), { '7': 1 });
});

test('export rereads promises under the writer lock and refuses a changed value without a generic quota warning', async () => {
  for (const failure of ['changed', 'read exception']) {
    const f = fixture({ [MOVE]: JSON.stringify([move('i', { '5': 2 })]), [WC_PROMISE]: '[]' });
    const gate = f.pauseNextLock(), exporting = f.export();
    await gate.entered;
    if (failure === 'changed') f.values.set(WC_PROMISE, '[null]');
    else f.failRead((key) => { if (key === WC_PROMISE) throw new Error('late read failure'); });
    const before = f.snapshot(); gate.release(); await exporting;
    assert.deepEqual(f.snapshot(), before); assert.equal(f.writes.length, 0);
    assert.equal(f.files.length, 0); assert.equal(f.urls.length, 0); assert.equal(f.downloads.length, 0); assert.equal(f.copies, 0);
    assert.match(f.node('fullout').innerHTML, /cartas prometidas de «Mundial 2026»/);
    assert.doesNotMatch(f.node('fullout').innerHTML, /pode faltar espaço|guardado nas transferências/);
  }
});

test('direct copy construction also rejects corrupt promises instead of returning a false valid snapshot', () => {
  const f = fixture({ [MOVE]: JSON.stringify([move('i', { '5': 2 })]), [WC_PROMISE]: 'null' }), before = f.snapshot();
  assert.throws(() => f.run('makeFullCopy()'), (error) => error.code === 'FULL_PROMISES_UNREADABLE' && /Mundial 2026/.test(error.message));
  assert.deepEqual(f.snapshot(), before); assert.equal(f.writes.length, 0);
});

test('an earlier good complete copy still restores into corrupt current promises and can then be exported', async () => {
  const source = fixture({ [MOVE]: JSON.stringify([move('saved-i', { '5': 3 })]), [PROMISE]: JSON.stringify([{ who: 'Ana', code: '5', n: 1 }]), [WC_MOVE]: JSON.stringify([move('saved-w', { 'POR 15': 2 })]), [WC_PROMISE]: JSON.stringify([{ who: 'Rui', code: 'POR 15', n: 1 }]) });
  const body = source.run('JSON.stringify(makeFullCopy())');
  for (const raw of ['{broken', 'null', '{}', '[{"who":"","code":"5","n":1}]']) {
    const f = fixture({ [MOVE]: JSON.stringify([move('current-i', { '7': 2 })]), [PROMISE]: raw, [WC_PROMISE]: raw });
    await f.choose(body);
    assert.match(f.node('fullout').innerHTML, /id="fullgo"/);
    await f.confirm();
    assert.equal(f.reloads, 1);
    assert.deepEqual(f.json('positive(tally(readStoredMoves()))'), { '5': 3 });
    assert.equal(f.values.get(PROMISE), source.values.get(PROMISE));
    assert.equal(f.values.get(WC_PROMISE), source.values.get(WC_PROMISE));
    f.run('MOVES=readStoredMoves();applyMoves();loadPromises();');
    await f.export(); assert.equal(f.files.length, 1);
    assert.equal(f.run('readFullCopy(' + JSON.stringify(await f.files[0].text()) + ').refuse'), undefined);
  }
});

test('valid complete restore and undo still recover the original quantities and promises', async () => {
  const original = [{ who: 'Original', code: '7', n: 1 }];
  const f = fixture({ [MOVE]: JSON.stringify([move('current', { '7': 3 })]), [PROMISE]: JSON.stringify(original) });
  const source = fixture({ [MOVE]: JSON.stringify([move('saved', { '5': 2 })]), [PROMISE]: JSON.stringify([{ who: 'Saved', code: '5', n: 1 }]) });
  await f.choose(source.run('JSON.stringify(makeFullCopy())')); await f.confirm(); await f.undo();
  assert.equal(f.reloads, 2);
  assert.deepEqual(f.json('positive(tally(readStoredMoves()))'), { '7': 3 });
  assert.deepEqual(JSON.parse(f.values.get(PROMISE)), original);
  assert.equal(f.values.has('colecoes-antes-da-reposicao'), false);
});

test('undo of a recovery restores every original unreadable promise byte and unknown availability', async () => {
  const source = fixture({ [MOVE]: JSON.stringify([move('saved', { '5': 3 })]), [PROMISE]: JSON.stringify([{ who: 'Saved', code: '5', n: 1 }]), [WC_MOVE]: JSON.stringify([move('saved-w', { 'POR 15': 2 })]), [WC_PROMISE]: '[]' });
  for (const raw of ['{broken', 'null', '{}', '[{"who":"","code":"5","n":1}]']) {
    const f = fixture({ [MOVE]: JSON.stringify([move('current', { '7': 4 })]), [PROMISE]: raw, [WC_PROMISE]: raw });
    await f.choose(source.run('JSON.stringify(makeFullCopy())')); await f.confirm();
    const before = JSON.parse(f.values.get('colecoes-antes-da-reposicao'));
    assert.equal(before.parts.find(p => p.id === 'idolos').promisesRaw, raw);
    assert.equal(before.parts.find(p => p.id === 'mundial26').promisesRaw, raw);
    await f.undo();
    assert.equal(f.values.get(PROMISE), raw); assert.equal(f.values.get(WC_PROMISE), raw);
    assert.deepEqual(f.json('positive(tally(readStoredMoves()))'), { '7': 4 });
    f.run('MOVES=readStoredMoves();applyMoves();loadPromises();');
    assert.equal(f.run('readPromiseSnapshot().ok'), false);
    assert.ok(f.run('promiseReadProblem'));
    assert.equal(f.run('freeSpares("7")'), 0, 'unknown availability must not be shown as three free copies');
    assert.equal(f.values.has('colecoes-antes-da-reposicao'), false);
  }
});

test('undo preserves absence and exact whitespace of valid promise storage', async () => {
  const source = fixture({ [MOVE]: JSON.stringify([move('saved', { '5': 2 })]), [PROMISE]: '[]' });
  for (const raw of [undefined, '[]', '  [ { "who": "Original", "code": "7", "n": 1 } ]\n']) {
    const seed = { [MOVE]: JSON.stringify([move('current', { '7': 3 })]) };
    if (raw !== undefined) seed[PROMISE] = raw;
    const f = fixture(seed); await f.choose(source.run('JSON.stringify(makeFullCopy())')); await f.confirm(); await f.undo();
    assert.equal(f.values.get(PROMISE), raw);
    f.run('MOVES=readStoredMoves();applyMoves();loadPromises();');
    assert.equal(f.run('readPromiseSnapshot().ok'), true);
    assert.equal(f.run('freeSpares("7")'), raw?.includes('Original') ? 1 : 2);
  }
});

test('legacy undo snapshots without a raw promise field remain supported', async () => {
  const original = [{ who: 'Original', code: '7', n: 1 }];
  const f = fixture({ [MOVE]: JSON.stringify([move('current', { '7': 3 })]), [PROMISE]: JSON.stringify(original) });
  const source = fixture({ [MOVE]: JSON.stringify([move('saved', { '5': 2 })]), [PROMISE]: '[]' });
  await f.choose(source.run('JSON.stringify(makeFullCopy())')); await f.confirm();
  const before = JSON.parse(f.values.get('colecoes-antes-da-reposicao'));
  for (const part of before.parts) delete part.promisesRaw;
  f.values.set('colecoes-antes-da-reposicao', JSON.stringify(before)); await f.undo();
  assert.deepEqual(f.json('positive(tally(readStoredMoves()))'), { '7': 3 });
  assert.deepEqual(JSON.parse(f.values.get(PROMISE)), original);
});
