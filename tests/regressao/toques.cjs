'use strict';
// Node/VM regression: actual tap and lifecycle handlers, no browser or network.
// This supplements, and does not replace, unchanged browser cases 02 and 36.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');

async function phone(recovery = false) {
  const saved = new Map(), nodes = new Map(), events = new Map(), documentEvents = new Map();
  let reloads = 0;
  if (recovery) {
    saved.set('colecao-aberta', 'cat_fixture');
    saved.set('colecoes-gravacao-pendente-v1', JSON.stringify({ version: 1,
      entries: [['colecao-aberta', 'idolos', 'cat_fixture']] }));
  }
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, { id, dataset: {}, value: '', textContent: '', hidden: false,
      addEventListener() {}, scrollIntoView() {}, focus() {} });
    return nodes.get(id);
  };
  const document = { getElementById: node, querySelector: node, visibilityState: 'visible',
    addEventListener: (name, handler) => documentEvents.set(name, handler) };
  const context = vm.createContext({ console, document,
    navigator: recovery ? { locks: { request: async (_, fn) => fn() } } : {},
    location: { hash: '', pathname: '/', reload() { reloads++; } }, history: { replaceState() {} },
    localStorage: { getItem: key => saved.get(key) ?? null,
      setItem: (key, value) => saved.set(key, String(value)), removeItem: key => saved.delete(key) },
    addEventListener: (name, handler) => events.set(name, handler),
    setTimeout: () => 1, clearTimeout() {}, MutationObserver: class { observe() {} } });
  const run = text => vm.runInContext(text, context);
  const load = name => run(fs.readFileSync(path.join(root, 'src/js', name), 'utf8'));
  load('00-base.js');
  run(`const COL = {id:'fixture',store:'fixture'};
    const ORDER = new Map([['1',0],['2',1]]), SYNC = false;
    let VIEW = false, SWAP = false;
    const movesKey = c => c.store + '-moves', promisesKey = c => c.store + '-prometidas';
    const schedulePush = () => {}, pushIfPending = () => {}, render = () => {},
      updateTile = () => {}, scheduleRender = () => {}, loadPromises = () => {},
      isPromised = () => false, promisedOf = () => 0, dressPage = () => {},
      startHome = () => {}, atHome = () => false,
      remindCopy = () => {}, showFullNotice = () => {}, updateAddBar = () => {},
      renderShare = () => {}, renderFollows = () => {}, loadMyPhotos = () => {};`);
  load('05-transacoes.js');
  load('06-album.js');
  load('19-tocar.js');
  await load('22-arranque.js');
  assert.equal(run('canSave'), !recovery, 'startup enables writes only after a normal unrecovered load');
  return { run, saved, events, documentEvents, document,
    reloads: () => reloads,
    counts: () => JSON.parse(run('JSON.stringify(positive(tally(readStoredMoves())))')),
    tap: (code, minus = false) => run(`tapCard({dataset:{code:${JSON.stringify(code)}}}, ${minus}, 0, 0)`) };
}

(async () => {
  for (const event of ['pagehide', 'visibilitychange']) {
    const p = await phone(); p.tap('1');
    assert.equal(p.saved.has('fixture-moves'), false, 'tap is initially coalesced');
    if (event === 'pagehide') p.events.get(event)();
    else { p.document.visibilityState = 'hidden'; p.documentEvents.get(event)(); }
    // Deliberately inspect before awaiting any Promise: exit cannot wait for a lock.
    assert.deepEqual(p.counts(), { '1': 1 }, event + ' writes before returning');
    await Promise.resolve();
    p.events.get('pagehide')();
    assert.deepEqual(p.counts(), { '1': 1 }, 'a second lifecycle event never duplicates');
    console.log('PASS synchronous ' + event + ', without Web Locks, once only');
  }
  const zero = await phone(); zero.tap('1'); zero.tap('1', true);
  zero.events.get('pagehide')();
  assert.equal(zero.saved.has('fixture-moves'), false, 'immediate add/remove keeps no spurious ledger entries');
  assert.deepEqual(zero.counts(), {});
  console.log('PASS immediate add/remove retains the original empty-history semantics');

  const mixed = await phone(); mixed.tap('1'); mixed.tap('1'); mixed.tap('1', true); mixed.tap('2');
  mixed.events.get('pagehide')();
  assert.deepEqual(mixed.counts(), { '1': 1, '2': 1 });
  console.log('PASS a coalesced group saves exact net quantities on immediate exit');

  const recovered = await phone(true);
  assert.equal(recovered.saved.get('colecao-aberta'), 'idolos');
  assert.equal(recovered.saved.has('colecoes-gravacao-pendente-v1'), false);
  assert.equal(recovered.reloads(), 1, 'startup reloads before using the previously resolved COL/SET');
  recovered.tap('1');
  assert.equal(recovered.saved.has('fixture-moves'), false, 'no tap can write with the stale pre-recovery collection');
  console.log('PASS startup recovery reloads immutable collection metadata before enabling edits');
})().catch(error => { console.error(error); process.exitCode = 1; });
