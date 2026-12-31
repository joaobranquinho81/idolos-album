'use strict';
// Regression checks for the real v2 backup module. Published browser tests are kept unchanged.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const MOVE = 'idolos-album-moves', PROMISE = 'idolos-album-prometidas', OWN = 'colecoes-minhas';
const BEFORE = 'colecoes-antes-da-reposicao', CATS = 'colecoes-catalogos-v1';
const move = (id, add, remove = {}, extra = {}) => ({ id, at: '2026-12-31T12:00:00.000Z', type: 'typed', add, remove, undone: false, ...extra });

function fixture(seed = {}, options = {}) {
  const values = new Map(Object.entries(seed)), nodes = new Map(), handlers = new Map(), downloads = [];
  let failWrite = null, queue = Promise.resolve(), pause = null, reloads = 0, copies = 0;
  const addHandler = (id, event, fn) => handlers.set(id + ':' + event, fn);
  const node = (id) => {
    if (!nodes.has(id)) nodes.set(id, {
      id, value: '', textContent: '', innerHTML: '', files: [], hidden: false, disabled: false,
      addEventListener: (event, fn) => addHandler(id, event, fn),
      querySelector: () => node(id + '-child'), querySelectorAll: () => [],
      scrollIntoView() {}, focus() {}, click() { downloads.push({ download: this.download, href: this.href }); }
    });
    return nodes.get(id);
  };
  const localStorage = {
    get length() { return values.size; }, key: (i) => [...values.keys()][i] ?? null,
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem(key, value) { if (failWrite) failWrite(key, String(value)); values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
  const locks = options.noLocks ? undefined : {
    request(...args) {
      const fn = args[args.length - 1], gate = pause; pause = null;
      const result = queue.then(async () => { if (gate) await gate; return fn(); });
      queue = result.catch(() => {}); return result;
    }
  };
  const context = vm.createContext({
    console, localStorage, navigator: { locks },
    document: { getElementById: node, createElement: (tag) => node(tag + '-' + nodes.size), addEventListener: (event, fn) => addHandler('document', event, fn) },
    addEventListener: (event, fn) => addHandler('window', event, fn),
    setTimeout: () => 1, clearTimeout() {},
    location: { hash: '', reload() { reloads++; } },
    File, Blob, TextEncoder, TextDecoder, URLSearchParams,
    URL: Object.assign(class extends URL {}, { createObjectURL: () => 'blob:backup-fixture', revokeObjectURL() {} }),
    matchMedia: () => ({ matches: false }),
    copyMade: () => { copies++; }
  });
  context.window = context;
  const run = (code) => vm.runInContext(code, context);
  for (const name of ['00-base.js', '00-config.js', '01-numeros.js', '02-catalogos.js', '02-idolos.js', '02-mundial.js', '03-colecoes.js', '04-cartas-ou-cromos.js', '05-transacoes.js']) {
    run(fs.readFileSync(path.join(root, 'src/js', name), 'utf8'));
  }
  run('let VIEW = false; let state = {}; function schedulePush() {} function render() {} function setDeal() {}');
  run('const photosToCopy = async () => ({}), withPhotoLock = (fn) => fn(), bringPhotos = async () => "", settlePhotos = async () => {};');      // photographs have their own journeys (41, 42)
  for (const name of ['06-album.js', '09-prometidas.js', '17-copia-completa.js']) run(fs.readFileSync(path.join(root, 'src/js', name), 'utf8'));
  run('MOVES=readStoredMoves(); applyMoves(); loadPromises(); canSave=true;');
  const json = (expression) => JSON.parse(run('JSON.stringify(' + expression + ')'));
  const event = (id, name = 'click', detail = {}) => handlers.get(id + ':' + name)?.({ target: { id }, preventDefault() {}, ...detail });
  return {
    values, node, context, localStorage, downloads, run, json, event,
    get reloads() { return reloads; }, get copies() { return copies; },
    fail(fn) { failWrite = fn; },
    async choose(body) {
      node('fullfile').files = [{ size: Buffer.byteLength(body), text: async () => body }]; node('fullfile').value = 'same-file.txt';
      await event('fullfile', 'change'); return node('fullout').innerHTML;
    },
    confirm: () => event('fullout', 'click', { target: { id: 'fullgo' } }),
    undo: () => event('fullout', 'click', { target: { id: 'fullundo' } }),
    export: () => event('fullsave'),
    pending(code = '2', n = 1) { run('TAP[' + JSON.stringify(code) + ']=' + n); },
    pauseNextLock() { let release; pause = new Promise((resolve) => { release = resolve; }); return release; },
    snapshot() { return Object.fromEntries([...values].filter(([key]) => /-moves$|-prometidas$|^colecoes-minhas$|^colecoes-catalogos-v1$/.test(key))); }
  };
}
const copy = (parts) => JSON.stringify({ format: 'colecoes-copia-completa', version: 1, at: '2026-12-31T12:00:00.000Z', collections: parts });
const part = (overrides = {}) => ({ id: 'idolos', title: 'Ídolos 2026-27', total: 314, word: 'carta', cards: 1, moves: [move('source', { '1': 1 })], promises: [], ...overrides });
const owned = (f) => f.json('positive(tally(readStoredMoves()))');
const untilLockQueued = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

test('failed tap settlement stops export before creating or downloading a file', async () => {
  const f = fixture({ [MOVE]: JSON.stringify([move('existing', { '1': 1 })]) }); f.pending();
  f.fail((key) => { if (key === MOVE) throw new Error('quota'); });
  await f.export();
  assert.equal(f.downloads.length, 0); assert.equal(f.copies, 0);
  assert.match(f.node('fullout').innerHTML, /toques por guardar/);
  assert.equal(f.run('held("2")'), 1); assert.deepEqual(owned(f), { '1': 1 });
});

test('failed tap settlement stops file reading and clears the input for another choice', async () => {
  const f = fixture(); f.pending(); let reads = 0;
  f.fail((key) => { if (key === MOVE) throw new Error('quota'); });
  f.node('fullfile').files = [{ size: 10, text: async () => { reads++; return copy([part()]); } }]; f.node('fullfile').value = 'same.txt';
  await f.event('fullfile', 'change');
  assert.equal(reads, 0); assert.equal(f.node('fullfile').value, ''); assert.equal(f.run('fullCopy'), null);
  assert.match(f.node('fullout').innerHTML, /toques por guardar/);
});

test('failed tap settlement stops both final restore and undo without replacing saved entries', async () => {
  const f = fixture({ [MOVE]: JSON.stringify([move('existing', { '1': 3 })]) });
  await f.choose(copy([part()])); f.pending(); const before = f.snapshot();
  f.fail((key) => { if (key === MOVE) throw new Error('quota'); });
  await f.confirm(); assert.deepEqual(f.snapshot(), before); assert.equal(f.reloads, 0);
  assert.equal(f.localStorage.getItem(BEFORE), null);
  assert.match(f.node('fullout').innerHTML, /toques por guardar/);
  const previous = JSON.stringify({ at: '2026-12-31', own: [], parts: [{ id: 'idolos', owned: { '7': 2 }, promises: [] }] });
  const undo = fixture({ [MOVE]: JSON.stringify([move('restored', { '1': 1 })]), [BEFORE]: previous });
  undo.pending(); undo.fail((key) => { if (key === MOVE) throw new Error('quota'); });
  const undoBefore = Object.fromEntries(undo.values); await undo.undo();
  assert.deepEqual(Object.fromEntries(undo.values), undoBefore); assert.equal(undo.reloads, 0);
  assert.match(undo.node('fullout').innerHTML, /toques por guardar/);
});

test('a tap after preview is saved, forces review, and a second confirmation restores the exact target', async () => {
  const f = fixture({ [MOVE]: JSON.stringify([move('existing', { '1': 1 })]) });
  await f.choose(copy([part()])); f.pending();
  await f.confirm();
  assert.deepEqual(owned(f), { '1': 1, '2': 1 }); assert.equal(f.reloads, 0);
  assert.equal(f.localStorage.getItem(BEFORE), null); assert.match(f.node('fullout').innerHTML, /O álbum mudou/);
  const beforeIds = f.json('readStoredMoves().map(m=>m.id)');
  await f.confirm();
  assert.equal(f.reloads, 1); assert.deepEqual(owned(f), { '1': 1 });
  assert.equal(f.run('Object.keys(TAP).length'), 0);
  for (const id of beforeIds) assert.ok(f.json('readStoredMoves().map(m=>m.id)').includes(id));
  await f.run('flushTaps()'); assert.deepEqual(owned(f), { '1': 1 });
});

test('a tap while waiting for the lock is settled outside it and invalidates the preview', async () => {
  const f = fixture({ [MOVE]: JSON.stringify([move('existing', { '1': 1 })]) }); await f.choose(copy([part()]));
  const release = f.pauseNextLock(), applying = f.confirm(); await untilLockQueued(); f.pending(); release(); await applying;
  assert.equal(f.reloads, 0); assert.deepEqual(owned(f), { '1': 1, '2': 1 });
  assert.match(f.node('fullout').innerHTML, /O álbum mudou/); assert.equal(f.run('Object.keys(TAP).length'), 0);
});

test('a newly saved promise also invalidates the complete-copy review', async () => {
  const f = fixture({ [MOVE]: JSON.stringify([move('existing', { '1': 3 })]) }); await f.choose(copy([part()]));
  f.localStorage.setItem(PROMISE, JSON.stringify([{ who: 'Rui', code: '1', n: 1 }]));
  await f.confirm(); assert.equal(f.reloads, 0); assert.deepEqual(owned(f), { '1': 3 });
  assert.match(f.node('fullout').innerHTML, /O álbum mudou/);
});

test('raw negative inventory is refused even when the positive-only total matches cards', () => {
  const f = fixture();
  const body = copy([part({ cards: 0, moves: [move('negative', {}, { '1': 2 })] })]);
  assert.match(f.run('readFullCopy(' + JSON.stringify(body) + ').refuse'), /estragado/);
  assert.deepEqual(f.snapshot(), {});
});

test('promises from several people are validated against aggregate duplicate stock', () => {
  const f = fixture();
  const base = { cards: 3, moves: [move('three', { '1': 3 })], promises: [{ who: 'Ana', code: '1', n: 1 }, { who: 'Rui', code: '1', n: 2 }] };
  assert.match(f.run('readFullCopy(' + JSON.stringify(copy([part(base)])) + ').refuse'), /estragado/);
  base.promises[1].n = 1;
  assert.equal(f.run('readFullCopy(' + JSON.stringify(copy([part(base)])) + ').refuse'), undefined);
});

test('existing malformed-file refusals preserve all saved state', async () => {
  const f = fixture({ [MOVE]: JSON.stringify([move('existing', { '7': 2 })]) }), before = f.snapshot();
  const bodies = [
    copy([part({ moves: [move('bad', { '1': -1 })] })]),
    copy([part({ moves: [move('bad', { '999': 1 })] })]),
    copy([part(), part()]),
    copy([part()]).slice(0, -8),
    copy([part()]).replace('"version":1', '"version":2')
  ];
  for (const body of bodies) {
    await f.choose(body); assert.match(f.node('fullout').innerHTML, /err/); assert.doesNotMatch(f.node('fullout').innerHTML, /id="fullgo"/);
    assert.deepEqual(f.snapshot(), before); assert.equal(f.run('fullCopy'), null);
  }
});

test('restore onto an empty phone preserves legacy IDs/history, promises and secret exclusion; repeating is idempotent', async () => {
  const source = fixture({
    [MOVE]: JSON.stringify([move('first', { '1': 3 }), move('undone', { '2': 1 }, {}, { undone: true })]),
    [PROMISE]: JSON.stringify([{ who: 'Rui', code: '1', n: 1 }]),
    'idolos-album-moves-share': 'SECRET-NOT-IN-BACKUP'
  });
  const body = source.run('JSON.stringify(makeFullCopy())'); assert.ok(!body.includes('SECRET-NOT-IN-BACKUP'));
  const target = fixture(); await target.choose(body); await target.confirm();
  assert.equal(target.localStorage.getItem(MOVE), source.localStorage.getItem(MOVE));
  assert.equal(target.localStorage.getItem(PROMISE), source.localStorage.getItem(PROMISE));
  const first = target.snapshot(); await target.choose(body); await target.confirm();
  assert.deepEqual(target.snapshot(), first);
});

test('a mid-restore quota failure rolls back every affected collection and preserves prior undo state', async () => {
  const f = fixture({
    [MOVE]: JSON.stringify([move('existing', { '7': 2 })]),
    [BEFORE]: JSON.stringify({ at: 'old', own: [], parts: [] }),
    'idolos-album-moves-share': 'keep-secret'
  });
  const body = copy([part(), { id: 'mundial26', title: 'Mundial 2026', total: 980, word: 'cromo', cards: 1, moves: [move('wc', { 'POR 15': 1 })], promises: [] }]);
  await f.choose(body); const before = Object.fromEntries(f.values); let failed = false;
  f.fail((key) => { if (key === 'mundial-2026-album-moves' && !failed) { failed = true; throw new Error('quota'); } });
  await f.confirm();
  assert.deepEqual(Object.fromEntries(f.values), before); assert.equal(f.reloads, 0);
  assert.match(f.node('fullout').innerHTML, /Não há espaço/);
});

test('undo settles pending taps then returns to pre-restore quantities without erasing history', async () => {
  const f = fixture({ [MOVE]: JSON.stringify([move('existing', { '7': 2 })]) });
  await f.choose(copy([part()])); await f.confirm(); f.run('MOVES=readStoredMoves();applyMoves();'); f.pending('2');
  await f.undo();
  assert.deepEqual(owned(f), { '7': 2 }); assert.equal(f.run('Object.keys(TAP).length'), 0);
  const histories = f.json('readStoredMoves()'); assert.ok(histories.some((m) => m.id === 'existing'));
  assert.ok(histories.some((m) => m.type === 'taps' && m.add['2'] === 1)); assert.equal(f.localStorage.getItem(BEFORE), null);
});

test('choosing the same corrected file works after a refusal and after a read failure', async () => {
  const f = fixture(); await f.choose('{broken'); assert.equal(f.node('fullfile').value, '');
  await f.choose(copy([part()])); assert.match(f.node('fullout').innerHTML, /id="fullgo"/); assert.equal(f.node('fullfile').value, '');
  f.node('fullfile').files = [{ size: 5, text: async () => { throw new Error('read'); } }]; await f.event('fullfile', 'change');
  assert.match(f.node('fullout').innerHTML, /ler o ficheiro/); assert.equal(f.node('fullfile').value, '');
  await f.choose(copy([part()])); assert.match(f.node('fullout').innerHTML, /id="fullgo"/);
});

test('a slow earlier file read cannot replace the newer chosen backup preview', async () => {
  const f = fixture(); let finish;
  f.node('fullfile').files = [{ size: 10, text: () => new Promise((resolve) => { finish = resolve; }) }];
  const reading = f.event('fullfile', 'change'); await untilLockQueued();
  await f.choose(copy([part({ cards: 2, moves: [move('newer', { '7': 2 })] })]));
  finish(copy([part()])); await reading;
  assert.equal(f.run('fullCopy.parts[0].target["7"]'), 2); assert.equal(f.run('fullCopy.parts[0].target["1"]'), undefined);
});

test('unsupported writer locks explain the limitation and do not run advanced backup mutations', async () => {
  const f = fixture({ [MOVE]: JSON.stringify([move('existing', { '1': 1 })]) }, { noLocks: true });
  const before = f.snapshot(); await f.choose(copy([part()]));
  assert.deepEqual(f.snapshot(), before); assert.equal(f.reloads, 0);
  assert.match(f.node('fullout').innerHTML + f.node('live').textContent, /[Aa]tualiza|navegador/);
});

const catalogue = (id = 'cat_fixture001', overrides = {}) => ({
  schemaVersion: 1, id, revision: 1, title: 'Coleção inventada', word: 'cromo', publisher: 'Editora inventada', season: '2026', edition: 'Exemplo', market: 'PT',
  release: { precision: 'unknown', value: null }, source: { label: 'Catálogo de teste', url: null, recordedOn: null },
  sections: [{ id: 'base', name: 'Base', kind: 'base' }, { id: 'optional', name: 'Extra', kind: 'optional' }],
  cards: [{ code: '00', section: 'base', name: 'João', image: { status: 'none', url: null } }, { code: 'POR 15', section: 'base', name: 'Portugal' }, { code: 'AU-1', section: 'optional', name: 'Extra' }],
  ...overrides
});

test('catalogue definition and exact codes restore on an empty phone with base and optional membership intact', async () => {
  const def = catalogue(), key = 'colecao-' + def.id + '-moves', pk = 'colecao-' + def.id + '-prometidas';
  const source = fixture({ [CATS]: JSON.stringify([def]), [key]: JSON.stringify([move('printed-codes', { '00': 2, 'POR 15': 1, 'AU-1': 1 })]), [pk]: JSON.stringify([{ who: 'Ana', code: '00', n: 1 }]) });
  const body = source.run('JSON.stringify(makeFullCopy())');
  const target = fixture(); await target.choose(body); assert.match(target.node('fullout').innerHTML, /coleção nova/); await target.confirm();
  assert.equal(target.localStorage.getItem(key), source.localStorage.getItem(key)); assert.equal(target.localStorage.getItem(pk), source.localStorage.getItem(pk));
  assert.deepEqual(target.json('collections().find(c=>c.catalogue).codes'), ['00', 'POR 15', 'AU-1']);
  assert.equal(target.run('collections().find(c=>c.catalogue).baseTotal'), 2); assert.equal(target.run('collections().find(c=>c.catalogue).optionalTotal'), 1);
  assert.deepEqual(target.json('Catalogues.registry(localStorage.getItem(CATALOGUE_KEY))'), source.json('Catalogues.registry(localStorage.getItem(CATALOGUE_KEY))'));
  const saved = target.snapshot(); await target.choose(body); await target.confirm(); assert.deepEqual(target.snapshot(), saved);
});

test('an empty imported catalogue is included in backup and can be restored without holdings', async () => {
  const source = fixture({ [CATS]: JSON.stringify([catalogue()]) });
  const body = source.run('JSON.stringify(makeFullCopy())'); assert.equal(JSON.parse(body).collections.length, 1);
  const target = fixture(); await target.choose(body); await target.confirm();
  assert.equal(target.run('collections().filter(c=>c.catalogue).length'), 1);
  assert.equal(target.run('collections().find(c=>c.catalogue).id'), 'cat_fixture001');
});

test('a different definition for an existing catalogue ID is refused without reinterpreting stored codes', async () => {
  const def = catalogue(), key = 'colecao-' + def.id + '-moves';
  const source = fixture({ [CATS]: JSON.stringify([def]), [key]: JSON.stringify([move('known', { 'POR 15': 1 })]) });
  const body = source.run('JSON.stringify(makeFullCopy())');
  const target = fixture({ [CATS]: JSON.stringify([catalogue(undefined, { revision: 2 })]), [key]: JSON.stringify([move('local', { '00': 1 })]) });
  const before = Object.fromEntries(target.values); await target.choose(body);
  assert.match(target.node('fullout').innerHTML, /catálogo.*diferente/); assert.doesNotMatch(target.node('fullout').innerHTML, /id="fullgo"/);
  assert.deepEqual(Object.fromEntries(target.values), before);
});

test('undo removes only backup-introduced catalogue definitions and preserves later unrelated catalogues', async () => {
  const first = catalogue(), second = catalogue('cat_later002', { title: 'Outra coleção inventada' });
  const source = fixture({ [CATS]: JSON.stringify([first]), ['colecao-' + first.id + '-moves']: JSON.stringify([move('catalogue-card', { '00': 1 })]) });
  const target = fixture(); await target.choose(source.run('JSON.stringify(makeFullCopy())')); await target.confirm();
  target.localStorage.setItem(CATS, JSON.stringify([first, second]));
  const unrelatedKey = 'colecao-' + second.id + '-moves', unrelated = JSON.stringify([move('later', { 'POR 15': 1 })]); target.localStorage.setItem(unrelatedKey, unrelated);
  await target.undo();
  assert.deepEqual(target.json('Catalogues.registry(localStorage.getItem(CATALOGUE_KEY)).map(d=>d.id)'), [second.id]);
  assert.equal(target.localStorage.getItem(unrelatedKey), unrelated);
  assert.deepEqual(target.json('positive(tally(JSON.parse(localStorage.getItem("colecao-cat_fixture001-moves")),new Set(["00","POR 15","AU-1"])))'), {});
});

test('quota failure while adding a catalogue restores its registry and all preceding ledger writes', async () => {
  const source = fixture({ [CATS]: JSON.stringify([catalogue()]), 'colecao-cat_fixture001-moves': JSON.stringify([move('catalogue-card', { '00': 1 })]) });
  const target = fixture({ [MOVE]: JSON.stringify([move('keep', { '5': 1 })]) }); await target.choose(source.run('JSON.stringify(makeFullCopy())'));
  const before = Object.fromEntries(target.values); let failed = false;
  target.fail((key) => { if (key === CATS && !failed) { failed = true; throw new Error('quota'); } });
  await target.confirm();
  assert.deepEqual(Object.fromEntries(target.values), before); assert.equal(target.reloads, 0); assert.match(target.node('fullout').innerHTML, /Não há espaço/);
});
