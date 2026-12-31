'use strict';
// Actual ledger, strict promise reader and Finish Plan controller in a small DOM
// fixture. These are lifecycle/state checks, not a claim of browser acceptance.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const source = (name) => fs.readFileSync(path.join(root, 'src/js', name), 'utf8');
const MK = 'fixture-status-moves', PK = 'fixture-status-prometidas';
const promise = (n = 1) => [{ who: 'Invented private person', code: '1', n }];

function fixture({ language = 'pt', initialPromises = promise(), events = true } = {}) {
  const nodes = new Map(), listeners = new Map(), windowListeners = new Map(), timers = new Map();
  const writes = [], emitted = [], copied = [], reads = [];
  let timerId = 0, failNextMove = false, denyPromises = false;
  const data = new Map([
    [MK, JSON.stringify([{ id: 'initial', type: 'typed', at: '2026-12-31T12:00:00.000Z', add: { '1': 3, '2': 1 }, remove: {}, undone: false }])],
    [PK, JSON.stringify(initialPromises)], ['collectibles.language.v1', language]
  ]);
  const document = { activeElement: null };
  class Element {
    constructor(tag = 'div', id = '') {
      this.tagName = tag.toUpperCase(); this.id = id; this.dataset = {}; this.attributes = {};
      this.children = []; this.parentElement = null; this.handlers = new Map();
      this.value = ''; this.textContent = ''; this.hidden = false; this.disabled = false; this.open = false;
      this.selectionStart = 0; this.selectionEnd = 0; this.scrollTop = 0;
      const classes = new Set();
      this.classList = { add: (s) => classes.add(s), remove: (s) => classes.delete(s) };
    }
    addEventListener(name, fn) { const list = this.handlers.get(name) || []; list.push(fn); this.handlers.set(name, list); }
    async fire(name, extra = {}) { for (const fn of this.handlers.get(name) || []) await fn({ type: name, currentTarget: this, ...extra }); }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    append(...items) { for (const item of items) { item.parentElement = this; this.children.push(item); } }
    replaceChildren(...items) { this.children = []; this.append(...items); }
    querySelectorAll(selector) {
      const descendants = this.children.flatMap((item) => [item, ...item.querySelectorAll('*')]);
      if (selector === '*') return descendants;
      if (selector === 'details' || selector === 'details[open]') return descendants.filter((item) => item.tagName === 'DETAILS' && (selector === 'details' || item.open));
      return descendants.filter((item) => item.tagName.toLowerCase() === selector);
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    closest(selector) { return selector === '[data-finish-section]' && this.dataset.finishSection ? this : this.parentElement?.closest(selector) || null; }
    focus() { document.activeElement = this; }
    showModal() { this.open = true; }
    close() { this.open = false; return this.fire('close'); }
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
    select() { this.setSelectionRange(0, this.value.length); }
  }
  const node = (id) => { if (!nodes.has(id)) nodes.set(id, new Element(id === 'finish-plan' ? 'dialog' : 'div', id)); return nodes.get(id); };
  Object.assign(document, {
    body: new Element('body'), getElementById: node, createElement: (tag) => new Element(tag),
    querySelector: () => null,
    addEventListener(name, fn) { const list = listeners.get(name) || []; list.push(fn); listeners.set(name, list); },
    dispatchEvent(event) { emitted.push(event.type); for (const fn of listeners.get(event.type) || []) fn(event); return true; }
  });
  class MockEvent { constructor(type) { this.type = type; } }
  const storage = {
    getItem(key) { reads.push(key); if (key === PK && denyPromises) throw new Error('Read unavailable'); return data.get(key) ?? null; },
    setItem(key, value) {
      if (key === MK && failNextMove) { failNextMove = false; throw new Error('QuotaExceededError'); }
      data.set(key, String(value)); writes.push([key, String(value)]);
    }, removeItem(key) { data.delete(key); writes.push([key, null]); }
  };
  const sandbox = { console, document, localStorage: storage,
    navigator: { languages: [language + (language === 'pt' ? '-PT' : '-GB')], clipboard: { async writeText(text) { copied.push(text); } } },
    addEventListener(name, fn) { windowListeners.set(name, fn); },
    setTimeout(fn) { const id = ++timerId; timers.set(id, fn); return id; },
    clearTimeout(id) { timers.delete(id); }
  };
  if (events) sandbox.Event = MockEvent;
  const context = vm.createContext(sandbox), run = (code) => vm.runInContext(code, context);
  run(source('00-base.js'));
  run(`const COL={id:'fixture',title:'Invented album',store:'fixture-status',own:true};
    const ALL=['1','2','3'], ORDER=new Map(ALL.map((code,index)=>[code,index]));
    const SET={sections:[{id:'all',name:'Invented section',codes:ALL}],ranges:codes=>codes.join(', ')};
    const LIST_MARK='FIXTURE-LISTA', movesKey=col=>col.store+'-moves', promisesKey=col=>col.store+'-prometidas';
    const W=text=>text, byOrder=(a,b)=>Number(a)-Number(b), isAuto=()=>false, schedulePush=()=>{};
    let VIEW=false, collectionWriteRecovered=false, collectionWriteProblem='';
    const WRITE_RECOVERY='recovery', WRITE_RELOAD='reload';
    const state={dget:'',dgive:'',friend:'',para:''};
    function render(){document.dispatchEvent({type:'collectibles-album-rendered'});}`);
  for (const name of ['06-album.js', '09-prometidas.js', '23-comunidade-idioma.js', '25-concluir-modelo.js']) run(source(name));
  run('MOVES=readStoredMoves();applyMoves();loadPromises();canSave=true;');
  run(source('26-concluir.js'));
  return {
    node, data, writes, emitted, copied, reads, run,
    open: () => node('finish-open').fire('click'),
    copy: () => node('finish-copy').fire('click'),
    refresh: () => document.dispatchEvent({ type: 'collectibles-album-rendered' }),
    deny(value) { denyPromises = value; },
    failNextWrite() { failNextMove = true; },
    async retry() { const entry = [...timers].at(-1); assert.ok(entry, 'a retry was scheduled'); timers.delete(entry[0]); await entry[1](); },
    raw: () => Object.fromEntries(data),
    setLanguage(value) { data.set('collectibles.language.v1', value); document.dispatchEvent({ type: 'collectibles-language-change', detail: { language: value } }); }
  };
}

test('Finish Plan fresh-reads reservations without mutating cached reservations or storage', async () => {
  const f = fixture({ initialPromises: [] });
  f.data.set(PK, JSON.stringify(promise(1))); // changed after the cached list was loaded
  const before = f.raw(); await f.open();
  assert.equal(f.run('PROMISES.length'), 0, 'the read-only plan does not replace the cached promise state');
  assert.equal(f.node('finish-available-count').textContent, '1', 'fresh promise reserves one of the two duplicates');
  assert.equal(f.node('finish-promised-count').textContent, '1');
  assert.equal(f.node('finish-content').hidden, false);
  assert.deepEqual(f.raw(), before); assert.deepEqual(f.writes, []);
});

test('unknown reservation bytes hide plan figures and disable copying with a specific PT/EN message', async () => {
  for (const language of ['pt', 'en']) {
    const f = fixture({ language }); await f.open();
    f.data.set(PK, '[{broken promises'); const before = f.raw();
    f.refresh();
    assert.equal(f.node('finish-content').hidden, true);
    assert.equal(f.node('finish-problem').hidden, false);
    assert.match(f.node('finish-problem').textContent, language === 'pt' ? /ler as cartas prometidas.*confirmar as repetidas/ : /promised copies could not be read.*cannot be confirmed/);
    assert.equal(f.node('finish-copy').disabled, true);
    await f.copy(); assert.deepEqual(f.copied, [], 'even a programmatic click cannot copy the stale list');
    assert.deepEqual(f.raw(), before); assert.deepEqual(f.writes, []);
  }
});

test('a fresh read failure cannot be masked by a valid cached reservation list', async () => {
  const f = fixture(); const before = f.raw(); f.deny(true); await f.open();
  assert.equal(f.run('PROMISES.length'), 1, 'valid cached data still exists');
  assert.equal(f.run('promiseReadProblem'), '', 'the new view cannot rely on this cached flag');
  assert.equal(f.node('finish-content').hidden, true);
  assert.equal(f.node('finish-copy').disabled, true);
  assert.match(f.node('finish-problem').textContent, /prometidas/);
  assert.deepEqual(f.raw(), before); assert.deepEqual(f.writes, []);
});

test('a newly readable reservation snapshot restores the plan without clearing a cached error or writing data', async () => {
  const f = fixture(); f.data.set(PK, 'null'); f.run('loadPromises()');
  assert.notEqual(f.run('promiseReadProblem'), '');
  await f.open(); assert.equal(f.node('finish-content').hidden, true);
  f.data.set(PK, JSON.stringify(promise(2))); const before = f.raw(); f.refresh();
  assert.equal(f.node('finish-content').hidden, false);
  assert.equal(f.node('finish-available-count').textContent, '0');
  assert.equal(f.node('finish-promised-count').textContent, '2');
  assert.notEqual(f.run('promiseReadProblem'), '', 'fresh plan snapshot does not mutate the core reader status');
  assert.deepEqual(f.raw(), before); assert.deepEqual(f.writes, []);
});

test('the open plan clears the failed-save warning after a successful retry without another user action', async () => {
  const f = fixture(); f.run("TAP={'3':1};"); await f.open();
  assert.equal(f.node('finish-pending').hidden, false);
  assert.match(f.node('finish-pending').textContent, /A guardar/);
  f.failNextWrite(); await f.run('flushTaps()');
  assert.equal(f.node('finish-pending').hidden, false);
  assert.match(f.node('finish-pending').textContent, /ainda não ficaram guardadas/);
  assert.equal(f.run('unsaved'), true);
  await f.retry();
  assert.equal(f.run('unsaved'), false);
  assert.equal(f.node('updated').textContent, 'guardado neste telemóvel');
  assert.equal(f.node('finish-pending').hidden, true, 'the targeted status event refreshes the still-open plan');
  assert.equal(f.node('finish-missing-count').textContent, '0');
  const ledger = JSON.parse(f.data.get(MK));
  assert.equal(ledger.length, 2); assert.equal(ledger[1].add['3'], 1, 'the failed attempt was not duplicated');
  assert.equal(f.writes.filter(([key]) => key === MK).length, 1);
  assert.equal(f.emitted.filter((name) => name === 'collectibles-save-state-change').length, 2);
});

test('the targeted notification leaves the synchronous page-exit write intact', async () => {
  const f = fixture(); f.run("TAP={'3':1};");
  const pending = f.run('flushTaps()');
  const savedBeforeAwait = JSON.parse(f.data.get(MK));
  assert.equal(savedBeforeAwait.length, 2); assert.equal(savedBeforeAwait[1].add['3'], 1);
  await pending;
  assert.equal(f.run('unsaved'), false);
});

test('status changes remain safe in the old non-DOM regression harness without Event', async () => {
  const f = fixture({ events: false }); f.run("TAP={'3':1};"); f.failNextWrite();
  await f.run('flushTaps()'); await f.retry();
  assert.equal(f.run('unsaved'), false);
  assert.equal(JSON.parse(f.data.get(MK)).length, 2);
});

test('one available code uses singular wording in Portuguese and English', async () => {
  const f = fixture(); await f.open();
  assert.equal(f.node('finish-distinct-note').textContent, 'As repetidas disponíveis correspondem a 1 código diferente.');
  f.setLanguage('en');
  assert.equal(f.node('finish-distinct-note').textContent, 'Available duplicate copies cover 1 different code.');
  assert.deepEqual(f.writes, []);
});
