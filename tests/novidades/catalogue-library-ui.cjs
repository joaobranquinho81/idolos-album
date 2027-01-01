'use strict';
// Actual directory/controller/importer/transaction modules with disposable DOM
// and storage. These checks do not replace browser or physical-phone testing.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const source = (name) => fs.readFileSync(path.join(root, 'src/js', name), 'utf8');
const directory = JSON.parse(fs.readFileSync(path.join(root, 'src/dados/biblioteca.json'), 'utf8'));
const CATS = 'colecoes-catalogos-v1', CHOICE = 'colecao-aberta', LANGUAGE = 'collectibles.language.v1';
const clone = (value) => JSON.parse(JSON.stringify(value));
const move = (id, add) => ({ id, at: '2026-12-31T12:00:00.000Z', type: 'typed', add, remove: {}, undone: false });
function readyDefinition() {
  return {
    schemaVersion: 1, id: 'cat_libraryfixture', revision: 1, title: 'Invented collection', word: 'cromo', publisher: 'Invented Publisher', season: '2027', edition: 'UK fixture edition', market: 'GB',
    release: { precision: 'month', value: '2027-02' }, source: { label: 'Synthetic checklist', url: 'https://publisher.example.org/checklist', recordedOn: '2026-12-31' },
    sections: [{ id: 'base', name: 'Base', kind: 'base' }, { id: 'extras', name: 'Extra', kind: 'optional' }],
    cards: [{ code: '00', section: 'base', name: 'Zero' }, { code: 'POR 15', section: 'base', name: 'Named fixture' }, { code: 'AU-1', section: 'extras', name: 'Optional fixture' }]
  };
}
function readyEntry(definition = readyDefinition()) {
  return {
    id: 'lib_ready_fixture', title: definition.title, publisher: definition.publisher, season: definition.season, edition: definition.edition, market: definition.market,
    release: { status: 'announced', ...definition.release }, source: { label: definition.source.label, url: definition.source.url, checkedOn: '2026-12-31' },
    checklist: { status: 'ready', baseTotal: definition.cards.filter((c) => c.section === 'base').length, optionalTotal: definition.cards.filter((c) => c.section === 'extras').length, sourceURL: definition.source.url },
    images: { status: 'not_ready', sourceURL: null }, builtInId: null, catalogue: definition,
    note: 'Dados inventados apenas para testes.', note_en: 'Invented data for tests only.'
  };
}
const withReady = (definition = readyDefinition()) => ({ ...clone(directory), entries: [...clone(directory.entries), readyEntry(definition)] });

// `files`: what this site answers for its own small files (none = no network). Anything else asked for is counted as outside.
function fixture({ data = directory, seed = {}, language = 'pt', noLocks = false, viewing = false, files = {} } = {}) {
  const values = new Map(Object.entries({ [LANGUAGE]: language, ...seed }));
  const nodes = new Map(), documentHandlers = new Map(), windowHandlers = new Map(), writes = [];
  let failure = null, readFailure = null, queue = Promise.resolve(), reloads = 0; const asked = [], outside = [];
  const document = { activeElement: null };
  class Element {
    constructor(tag = 'div', id = '') {
      this.tagName = tag.toUpperCase(); this.id = id; this.dataset = {}; this.attributes = {}; this.children = []; this.handlers = new Map();
      this.parentElement = null; this.value = ''; this._text = ''; this.innerHTML = ''; this.files = []; this.style = {};
      this.hidden = false; this.disabled = false; this.open = false; this.scrollTop = 0;
      const classes = new Set(); this.classList = { add: (name) => classes.add(name), remove: (name) => classes.delete(name), contains: (name) => classes.has(name) };
    }
    set textContent(value) { this._text = String(value); this.children = []; }
    get textContent() { return this._text + this.children.map((c) => c.textContent).join(' '); }
    addEventListener(name, fn) { const handlers = this.handlers.get(name) || []; handlers.push(fn); this.handlers.set(name, handlers); }
    async fire(name, extra = {}) { for (const fn of this.handlers.get(name) || []) await fn({ type: name, target: this, currentTarget: this, preventDefault() {}, ...extra }); }
    click() { return this.fire('click'); }
    append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child); } }
    replaceChildren(...children) { this._text = ''; this.children = []; this.append(...children); }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    getAttribute(name) { return this.attributes[name] ?? null; }
    hasAttribute(name) { return Object.hasOwn(this.attributes, name); }
    querySelectorAll(selector) {
      const all = this.children.flatMap((child) => [child, ...child.querySelectorAll('*')]);
      if (selector === '*') return all;
      if (selector === '[data-library-action]') return all.filter((child) => child.dataset.libraryAction);
      return all.filter((child) => child.tagName.toLowerCase() === selector);
    }
    querySelector(selector) {
      const found = this.querySelectorAll(selector)[0];
      if (found) return found;
      if (['colnew', 'colform', 'promised'].includes(this.id)) return node(this.id + ':' + selector);
      return null;
    }
    closest() { return this; }
    focus() { document.activeElement = this; }
    scrollIntoView() {}
    showModal() { this.open = true; }
    close() { this.open = false; return this.fire('close'); }
  }
  const node = (id) => { if (!nodes.has(id)) nodes.set(id, new Element(['library', 'cols', 'community'].includes(id) ? 'dialog' : 'div', id)); return nodes.get(id); };
  Object.assign(document, {
    body: new Element('body'), getElementById: node, createElement: (tag) => new Element(tag),
    querySelectorAll: () => [], querySelector: () => null,
    createTreeWalker: () => ({ nextNode: () => null }),
    addEventListener(name, fn) { const handlers = documentHandlers.get(name) || []; handlers.push(fn); documentHandlers.set(name, handlers); },
    dispatchEvent(event) { for (const fn of documentHandlers.get(event.type) || []) fn(event); return true; }
  });
  const localStorage = {
    get length() { return values.size; }, key: (i) => [...values.keys()][i] ?? null,
    getItem(key) { if (readFailure) readFailure(key); return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { if (failure) failure(key, String(value)); values.set(key, String(value)); writes.push([key, String(value)]); },
    removeItem(key) { if (failure) failure(key, null); values.delete(key); writes.push([key, null]); }
  };
  const context = vm.createContext({
    console, document, localStorage, URL, URLSearchParams, TextEncoder, TextDecoder, Intl, File, Blob,
    navigator: { languages: [language === 'auto' ? 'en-GB' : language], locks: noLocks ? undefined : { request(...args) {
      const fn = args[args.length - 1], result = queue.then(fn); queue = result.catch(() => {}); return result;
    } } },
    setTimeout: () => 1, clearTimeout() {},
    addEventListener(name, fn) { const handlers = windowHandlers.get(name) || []; handlers.push(fn); windowHandlers.set(name, handlers); },
    location: { hash: '', reload() { reloads++; } },
    NodeFilter: { SHOW_ELEMENT: 1, SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 },
    AbortController,
    async fetch(address) {
      if (!/^(?:diretorio|catalogos)\/[a-z0-9_-]+\.json$/.test(address)) { outside.push(address); throw new Error('The directory must not fetch or install external data.'); }
      asked.push(address);
      const file = typeof files[address] === 'function' ? await files[address]() : files[address];
      if (file === undefined) throw new TypeError('offline');
      return file instanceof Response ? file : new Response(JSON.stringify(file), { headers: { 'Content-Type': 'application/json' } });
    }
  });
  context.window = context;
  const run = (code) => vm.runInContext(code, context);
  for (const name of ['00-base.js', '00-config.js', '01-numeros.js', '02-catalogos.js', '02-idolos.js', '02-mundial.js', '03-colecoes.js', '04-cartas-ou-cromos.js', '05-transacoes.js']) run(source(name));
  run('let VIEW=' + viewing + ';const SYNC=false;let state={};function render(){}function schedulePush(){}function setDeal(){}');
  for (const name of ['06-album.js', '09-prometidas.js', '15-colecoes.js', '15-importar-catalogo.js', '17-copia-completa.js', '23-comunidade-idioma.js', '27-biblioteca-modelo.js']) run(source(name));
  run('MOVES=readStoredMoves();applyMoves();loadPromises();canSave=true;');
  run(source('28-biblioteca.js').replace('{/*BIBLIOTECA*/}', JSON.stringify(data)));
  return {
    run, node, values, writes, document, snapshot: () => Object.fromEntries(values),
    json: (expression) => JSON.parse(run('JSON.stringify(' + expression + ')')),
    get reloads() { return reloads; }, outside, asked, settle: () => new Promise((resolve) => setImmediate(resolve)),
    open: () => node('library-open').click(),
    cards: () => node('library-list').children.filter((child) => child.dataset.libraryEntry),
    card: (id) => node('library-list').children.find((child) => child.dataset.libraryEntry === id),
    async query(text) { node('library-query').value = text; await node('library-query').fire('input'); },
    country: (value) => node('library-countries').children.find((b) => b.dataset.libraryCountry === value).click(),
    year: (value) => node('library-years').children.find((b) => b.dataset.libraryYear === String(value)).click(),
    years: () => node('library-years').children.map((b) => b.dataset.libraryYear),
    headings: () => node('library-list').children.filter((child) => child.dataset.libraryYearTitle).map((child) => child.dataset.libraryYearTitle),
    pressed: (id) => node(id).children.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.libraryCountry || b.dataset.libraryYear),
    confirm: () => run('confirmCatalogue(document.getElementById("catconfirm"))'),
    cancel: () => run('clearCatalogueReview()'),
    fail: (fn) => { failure = fn; }, failRead: (fn) => { readFailure = fn; },
    language(value) { document.dispatchEvent({ type: 'collectibles-language-change', detail: { language: value } }); }
  };
}
const readyButton = (f) => f.card('lib_ready_fixture')?.querySelector('[data-library-action]');
const inventorySeed = () => ({
  'idolos-album-moves': JSON.stringify([move('existing-idolos', { '5': 2 })]),
  'mundial-2026-album-moves': JSON.stringify([move('existing-mundial', { 'POR 15': 3 })]),
  'mundial-2026-album-prometidas': JSON.stringify([{ who: 'Private fixture', code: 'POR 15', n: 1 }]),
  'colecao-cat_libraryfixture-moves': JSON.stringify([move('existing-catalogue', { '00': 2 })]),
  'colecao-cat_libraryfixture-prometidas': JSON.stringify([{ who: 'Another fixture', code: '00', n: 1 }]),
  'fixture-personal-photo': 'unchanged-image-reference'
});

test('opening, searching, filtering and selecting directory details never adds an album or writes storage', async () => {
  const f = fixture({ seed: inventorySeed() }), before = f.snapshot();
  await f.open(); assert.equal(f.node('library').open, true); assert.equal(f.cards().length, 12);
  for (const card of f.cards()) { card.querySelector('details').open = true; await card.querySelector('summary').click(); }
  await f.query('panini'); assert.ok(f.cards().length >= 2);
  await f.query(''); await f.node('library-ready').click(); assert.equal(f.cards().length, 11); assert.equal(f.node('library-ready').getAttribute('aria-pressed'), 'true');
  await f.country('PT'); assert.ok(f.cards().length > 0 && f.cards().length < 11); await f.year(f.years()[1]); await f.country('all'); await f.year('all');
  await f.node('library-ready').click(); assert.equal(f.cards().length, 12);
  await f.node('library-close').click();
  assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.writes, []); assert.deepEqual(f.outside, []);
  assert.equal(f.run('collections().length'), 2);
});

test('a release without a list cannot be added; a confirmed main collection can, and its card says what still waits', async () => {
  const f = fixture({ language: 'en' }); await f.open();
  const pending = f.cards().filter((card) => !card.querySelector('[data-library-action]'));
  assert.equal(pending.length, 1);
  for (const card of pending) {
    assert.match(card.textContent, /Checklist pending/);
    assert.match(card.textContent, /Discovered/); assert.equal(card.querySelectorAll('button').every((b) => b.disabled), true);
    assert.match(card.textContent, /Edition unconfirmed/); assert.match(card.textContent, /Market unconfirmed/);
    assert.ok(card.querySelectorAll('a').every((a) => a.href.startsWith('https:') && a.rel === 'noopener noreferrer'));
  }
  for (const [id, date] of [['lib_paniniefl202627', /18 Nov 2026/], ['lib_paninififa365adrenalyn2027', /Date unconfirmed/]]) {
    const card = f.cards().find((c) => c.dataset.libraryEntry === id);
    assert.equal(card.querySelector('[data-library-action]').dataset.libraryAction, 'review_import');
    assert.match(card.textContent, date); assert.match(card.textContent, /Main collection ready; extras unconfirmed/); assert.match(card.textContent, /Still unconfirmed: /);
  }
  const topps = pending.find((card) => card.textContent.includes('Topps'));
  assert.match(topps.textContent, /27 Jan 2027/);
  assert.deepEqual(f.writes, []); assert.deepEqual(f.outside, []);
});

test('built-ins show current counts and open through the existing collection chooser without an import', async () => {
  const f = fixture({ language: 'en', seed: inventorySeed() }); await f.open();
  const included = f.cards().filter((card) => card.querySelector('[data-library-action]')?.dataset.libraryAction === 'open_builtin');
  assert.equal(included.length, 2);
  assert.ok(included.some((card) => /314 codes/.test(card.textContent))); assert.ok(included.some((card) => /980 codes/.test(card.textContent)));
  for (const card of included) { assert.match(card.textContent, /Already included/); assert.match(card.textContent, /Existing images in this album stay as they are/); }
  const before = f.snapshot(); await included.find((card) => card.textContent.includes('Mundial 2026')).querySelector('[data-library-action]').click();
  assert.equal(f.values.get(CHOICE), 'mundial26'); assert.equal(f.reloads, 1); assert.equal(f.values.has(CATS), false);
  for (const [key, value] of Object.entries(before)) assert.equal(f.values.get(key), value);
  assert.deepEqual(f.writes.map(([key]) => key), [CHOICE]);
});

test('PT/EN follows the existing preference and language event without changing market or writing a preference', async () => {
  const f = fixture({ language: 'pt', data: withReady() }), before = f.snapshot(); await f.open();
  assert.equal(f.node('library-title').textContent, 'Biblioteca de coleções');
  assert.match(readyButton(f).textContent, /Adicionar aos meus álbuns/);
  f.language('en');
  assert.equal(f.node('library-title').textContent, 'Collection library'); assert.equal(f.node('library').lang, 'en');
  assert.equal(readyButton(f).textContent, 'Add to my albums'); assert.match(f.card('lib_ready_fixture').textContent, /UK fixture edition/);
  assert.match(f.card('lib_ready_fixture').textContent, /Month stated: 2027-02/);
  assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.writes, []);
  const auto = fixture({ language: 'auto' }); await auto.open(); assert.equal(auto.node('library-title').textContent, 'Collection library');
});

test('Add opens the real review without writes; explicit confirmation adds one exact catalogue and preserves holdings and photos', async () => {
  const f = fixture({ data: withReady(), language: 'en', seed: inventorySeed() }), before = f.snapshot();
  await f.open(); await readyButton(f).click();
  assert.equal(f.node('library').open, false); assert.equal(f.node('cols').open, true); assert.equal(f.node('cols').dataset.reviewing, '1'); assert.equal(f.node('catimport').open, false);
  assert.match(f.node('catreview').innerHTML, /id="catconfirm"/); assert.match(f.node('catreview').innerHTML, /Add to my shelf/);
  assert.match(f.node('catreview').innerHTML, /2 base \+ 1 optional/); assert.match(f.node('catreview').innerHTML, /Stated month: 2027-02/);
  assert.deepEqual(f.json('catalogueReview.definition.cards.map(card=>card.code)'), ['00', 'POR 15', 'AU-1']);
  assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.writes, []);
  await f.confirm();
  assert.equal(f.reloads, 1); assert.equal(f.values.get(CHOICE), 'cat_libraryfixture');
  assert.deepEqual(JSON.parse(f.values.get(CATS)).map((c) => c.id), ['cat_libraryfixture']);
  for (const [key, value] of Object.entries(before)) assert.equal(f.values.get(key), value);
  assert.equal(f.values.has('colecoes-gravacao-pendente-v1'), false); assert.deepEqual(f.outside, []);
});

test('cancelling a directory review leaves the registry and active collection unchanged', async () => {
  const f = fixture({ data: withReady(), seed: inventorySeed() }), before = f.snapshot(); await f.open(); await readyButton(f).click();
  f.cancel(); assert.equal(f.run('catalogueReview'), null); assert.equal(f.node('catreview').innerHTML, '');
  await f.confirm(); assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.writes, []); assert.equal(f.reloads, 0);
});

test('an identical installed revision opens the existing album; direct repeat review is a no-op', async () => {
  const definition = readyDefinition(), f = fixture({ data: withReady(definition), language: 'en', seed: { ...inventorySeed(), [CATS]: JSON.stringify([definition]) } });
  const before = f.snapshot(); await f.open();
  assert.equal(readyButton(f).dataset.libraryAction, 'already_added'); assert.equal(readyButton(f).textContent, 'Open album');
  assert.match(f.card('lib_ready_fixture').textContent, /In my albums/);
  assert.equal(f.run('reviewCatalogueDefinition(' + JSON.stringify(definition) + ',{language:"en"})'), false);
  assert.equal(f.run('catalogueReview'), null); assert.match(f.node('catreview').innerHTML, /already saved with the same revision/);
  assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.writes, []);
});

test('a newer valid revision uses the same update review and preserves all existing quantities', async () => {
  const old = readyDefinition(), next = clone(old); next.revision = 2; next.cards.push({ code: 'X 2', section: 'base', name: 'New exact code' });
  const seed = { ...inventorySeed(), [CATS]: JSON.stringify([old]) }, f = fixture({ data: withReady(next), seed, language: 'en' });
  await f.open(); assert.equal(readyButton(f).textContent, 'Review update'); await readyButton(f).click();
  assert.match(f.node('catreview').innerHTML, /Revision 1 → 2/); assert.match(f.node('catreview').innerHTML, /Update catalogue/);
  await f.confirm(); assert.equal(JSON.parse(f.values.get(CATS))[0].revision, 2);
  for (const [key, value] of Object.entries(inventorySeed())) assert.equal(f.values.get(key), value);
  assert.deepEqual(JSON.parse(f.values.get(CATS))[0].cards.map((c) => c.code), ['00', 'POR 15', 'AU-1', 'X 2']);
});

test('an installed revision conflict removes Add even if an old visible button is clicked', async () => {
  const f = fixture({ data: withReady(), language: 'en' }); await f.open(); const staleButton = readyButton(f);
  const conflicting = readyDefinition(); conflicting.market = 'PT';
  f.values.set(CATS, JSON.stringify([conflicting])); const before = f.snapshot();
  await staleButton.click();
  assert.equal(f.run('catalogueReview'), null); assert.equal(readyButton(f), null);
  assert.match(f.card('lib_ready_fixture').textContent, /needs review/);
  assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.writes, []);
});

test('a storage change after review refuses confirmation through the actual importer snapshot guard', async () => {
  const f = fixture({ data: withReady(), language: 'en', seed: inventorySeed() }); await f.open(); await readyButton(f).click();
  f.values.set('colecao-cat_libraryfixture-moves', JSON.stringify([move('new-other-tab', { 'POR 15': 1 })])); const before = f.snapshot();
  await f.confirm();
  assert.match(f.node('catreview').innerHTML, /changed after your review/); assert.deepEqual(f.snapshot(), before);
  assert.equal(f.values.has(CATS), false); assert.equal(f.reloads, 0); assert.deepEqual(f.writes, []);
});

test('a failed choice write rolls the registry back; an unsupported lock refuses without writes', async () => {
  const f = fixture({ data: withReady(), language: 'en', seed: inventorySeed() }); await f.open(); await readyButton(f).click();
  const before = f.snapshot(); f.fail((key) => { if (key === CHOICE) throw new Error('Quota'); }); await f.confirm();
  assert.deepEqual(f.snapshot(), before); assert.match(f.node('catreview').innerHTML, /could not be saved/); assert.equal(f.reloads, 0);
  const oldBrowser = fixture({ data: withReady(), language: 'en', noLocks: true }); await oldBrowser.open(); await readyButton(oldBrowser).click();
  const oldBefore = oldBrowser.snapshot(); await oldBrowser.confirm();
  assert.match(oldBrowser.node('catreview').innerHTML, /Update this browser/); assert.deepEqual(oldBrowser.snapshot(), oldBefore); assert.deepEqual(oldBrowser.writes, []);
});

test('unreadable saved catalogues fail closed rather than presenting installed albums as new', async () => {
  for (const blocked of [false, true]) {
    const f = fixture({ data: withReady(), language: 'en' });
    if (blocked) f.failRead((key) => { if (key === CATS) throw new Error('Read blocked'); }); else f.values.set(CATS, '{broken');
    const before = f.snapshot(); await f.open();
    assert.equal(f.cards().length, 0); assert.match(f.node('library-message').textContent, /could not be checked/);
    assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.writes, []);
  }
});

test('shared-view browsing has no enabled album actions and programmatic activation still cannot write', async () => {
  const f = fixture({ data: withReady(), viewing: true, language: 'en' }), before = f.snapshot(); await f.open();
  assert.match(f.node('library-message').textContent, /viewing a shared album/);
  for (const card of f.cards()) {
    const button = card.querySelector('[data-library-action]');
    if (button) { assert.equal(button.disabled, true); await button.click(); }
  }
  await f.node('library-my-albums').click();
  assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.writes, []); assert.equal(f.run('catalogueReview'), null);
});

test('a cancelled slow file read cannot replace the directory definition under review', async () => {
  const f = fixture({ data: withReady(), language: 'en' }); let release, started;
  const readingStarted = new Promise((resolve) => { started = resolve; });
  f.node('catfile').files = [{ size: 500, text: () => { started(); return new Promise((resolve) => { release = resolve; }); } }];
  const reading = f.run('readCatalogueFile()'); await readingStarted;
  await f.open(); await readyButton(f).click();
  const other = readyDefinition(); other.id = 'cat_laterfile'; other.title = 'Delayed file';
  release(JSON.stringify(other)); await reading;
  assert.equal(f.run('catalogueReview.definition.id'), 'cat_libraryfixture');
  assert.match(f.node('catreview').innerHTML, /Invented collection/); assert.doesNotMatch(f.node('catreview').innerHTML, /Delayed file/);
  assert.deepEqual(f.writes, []);
});

// ---- Lists and directory pages beside the page ----
function separateList(change = {}) {
  const whole = readyEntry(), definition = { ...whole.catalogue, ...change }, file = 'catalogos/' + whole.catalogue.id + '.json';
  return { file, definition, data: { ...clone(directory), entries: [...clone(directory.entries), { ...whole, catalogue: { file, id: whole.catalogue.id, revision: 1 } }] } };
}
const page = (ids, extra = {}) => ({ schemaVersion: 1, updatedOn: '2027-01-02', entries: ids.map((id) => ({ ...clone(readyEntry()), id, title: id, catalogue: null,
  checklist: { status: 'pending', baseTotal: 192, optionalTotal: null, sourceURL: null }, format: 'stickers', countries: ['GB'], ...extra })) });
const INDEX = 'diretorio/indice.json', P1 = 'pagina-1-0123456789ab.json', P2 = 'pagina-2-ba9876543210.json';
const pages = (one, two) => ({ [INDEX]: { schemaVersion: 1, updatedOn: '2027-01-02', total: 3, pages: two ? [P1, P2] : [P1] }, ['diretorio/' + P1]: one, ...(two ? { ['diretorio/' + P2]: two } : {}) });

test('Add reads the list only then, checks it against its entry and opens the same review and single confirmation', async () => {
  const { file, definition, data } = separateList(), f = fixture({ data, language: 'en', seed: inventorySeed(), files: { [file]: definition } }), before = f.snapshot();
  await f.open(); await f.settle(); assert.equal(f.asked.includes(file), false);
  await readyButton(f).click();
  assert.match(f.node('catreview').innerHTML, /Add to my shelf/); assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.writes, []);
  await f.confirm();
  assert.deepEqual(JSON.parse(f.values.get(CATS)).map((c) => c.id), ['cat_libraryfixture']);
  for (const [key, value] of Object.entries(before)) assert.equal(f.values.get(key), value);
});
test('a list that is missing, wrong, or a web page adds nothing, says so, and can be tried again', async () => {
  for (const [label, answer] of [['offline', undefined], ['page', new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } })], ['error', new Response('{}', { status: 503, headers: { 'Content-Type': 'application/json' } })],
    ['another revision', separateList({ revision: 9 }).definition], ['another album', separateList({ id: 'cat_notthisone' }).definition], ['one code fewer', { ...readyDefinition(), cards: readyDefinition().cards.slice(1) }]]) {
    const { file, definition, data } = separateList(), files = { [file]: answer }, f = fixture({ data, language: 'en', seed: inventorySeed(), files }), before = f.snapshot();
    await f.open(); await readyButton(f).click();
    assert.match(f.card('lib_ready_fixture').textContent, /could not be opened. Nothing was changed/, label);
    assert.equal(f.run('catalogueReview'), null, label); assert.deepEqual(f.snapshot(), before, label); assert.equal(f.node('library').open, true, label);
    files[file] = definition; await readyButton(f).click();
    assert.equal(f.run('catalogueReview.definition.id'), 'cat_libraryfixture', label);
  }
});
test('closing the library, or adding the album in another tab, while the list arrives leaves everything as it is', async () => {
  for (const other of [false, true]) {
    let arrive; const { file, definition, data } = separateList(), files = { [file]: () => new Promise((resolve) => { arrive = () => resolve(definition); }) };
    const f = fixture({ data, language: 'en', seed: inventorySeed(), files }); await f.open();
    const button = readyButton(f), pressed = button.click(); await f.settle();
    assert.equal(button.disabled, true);                                                    // a second tap does nothing
    if (other) f.values.set(CATS, JSON.stringify([definition])); else await f.node('library-close').click();
    const before = f.snapshot(); arrive(); await pressed;
    assert.equal(f.run('catalogueReview'), null); assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.writes, []);
    if (other) assert.equal(readyButton(f).textContent, 'Open album');
  }
});
test('directory pages join the library once, 24 cards at a time, without repeating a collection', async () => {
  const many = Array.from({ length: 40 }, (_, i) => 'lib_extra' + String(i).padStart(2, '0'));
  const f = fixture({ language: 'en', files: pages(page(many), page(['lib_extra00', 'lib_last', 'lib_mundial2026'])) }); await f.open(); await f.settle(); await f.settle();
  assert.match(f.node('library-count').textContent, /^53 collections/);                     // 12 + 40 + 1
  assert.equal(f.cards().length, 24); assert.equal(f.node('library-more').hidden, false);
  await f.node('library-more').click(); await f.node('library-more').click();
  const shown = f.cards().map((c) => c.dataset.libraryEntry); assert.equal(shown.length, 53); assert.equal(new Set(shown).size, 53); assert.equal(f.node('library-more').hidden, true);
  await f.query('extra07'); assert.equal(f.cards().length, 1); assert.match(f.cards()[0].textContent, /192 stated by the publisher/);
  await f.query(''); assert.equal(f.cards().length, 24);
  const count = f.asked.length; await f.node('library-close').click(); await f.open(); await f.settle();
  assert.equal(f.asked.length, count); assert.deepEqual(f.writes, []);
});
test('a failing directory keeps what the app has, says it is only a part, and asks again next time', async () => {
  const broken = page(['lib_bad']); broken.entries[0].source.url = 'http://example.org/not-https';
  for (const files of [{}, { [INDEX]: { schemaVersion: 1, pages: ['../config.json'] } }, pages(page(['lib_extra00']), broken), pages(page(['lib_extra00']), () => undefined)]) {
    const f = fixture({ language: 'en', files }); await f.open(); for (let i = 0; i < 4; i++) await f.settle();
    assert.ok(f.cards().length >= 12); assert.equal(f.card('lib_bad'), undefined); assert.match(f.node('library-message').textContent, /Only part of the library/);
    const asked = f.asked.length; await f.node('library-close').click(); await f.open(); assert.ok(f.asked.length > asked);
    assert.deepEqual(f.writes, []);
  }
});
test('every card has the same parts: readiness, name, number of codes, details and one button', async () => {
  const f = fixture({ data: withReady(), language: 'en' }); await f.open();
  const shape = (card) => card.children.map((c) => c.tagName + '.' + c.className).join(' ');
  assert.equal(new Set(f.cards().map(shape)).size, 1);
  for (const card of f.cards()) assert.match(card.textContent, /Ready to collect|Discovered/);
  assert.match(f.card('lib_paninififa365stickers2027').textContent, /501 codes · 5 optional/); assert.match(f.card('lib_mundial2026').textContent, /980 codes/);
});
test('the library is arranged by year, newest first, and narrows by country and year without a list to open', async () => {
  const f = fixture({ language: 'pt' }); await f.open();
  assert.equal(f.node('library-status').children.length, 0);                                 // no drop-down is filled any more
  assert.deepEqual(f.node('library-countries').children.map((b) => [b.dataset.libraryCountry, b.textContent]), [['all', 'Todos'], ['PT', 'Portugal'], ['GB', 'Reino Unido']]);
  assert.deepEqual(f.pressed('library-countries'), ['all']); assert.deepEqual(f.pressed('library-years'), ['all']);
  const years = f.years(); assert.equal(years[0], 'all'); assert.deepEqual(years.slice(1), [...years.slice(1)].sort((a, b) => b - a)); assert.ok(years.includes('2027') && years.includes('2026'));
  assert.deepEqual(f.headings(), years.slice(1));                                           // one heading for each year, in the same order
  const order = f.node('library-list').children.map((c) => c.dataset.libraryYearTitle ? 'Y' + c.dataset.libraryYearTitle : c.dataset.libraryEntry);
  assert.equal(order[0], 'Y2027'); assert.ok(order.indexOf('lib_paninififa365stickers2027') < order.indexOf('Y2026') && order.indexOf('Y2026') < order.indexOf('lib_mundial2026'));
  await f.year(2026); assert.deepEqual(f.headings(), ['2026']); assert.deepEqual(f.pressed('library-years'), ['2026']); const in2026 = f.cards().length; assert.ok(in2026 > 0 && in2026 < 12);
  assert.ok(f.cards().every((card) => /2026|2025\/26/.test(card.textContent)));
  await f.country('GB'); assert.deepEqual(f.pressed('library-countries'), ['GB']); assert.ok(f.cards().every((card) => /Reino Unido/.test(card.textContent)));
  assert.equal(f.card('lib_paninifutebol202526'), undefined);
  await f.country('PT'); assert.ok(f.card('lib_paninifutebol202526')); assert.match(f.card('lib_paninifutebol202526').textContent, /Portugal/);
  await f.query('não existe nenhuma assim'); assert.equal(f.cards().length, 0); assert.deepEqual(f.pressed('library-years'), ['all']);     // a year with nothing left goes back to all
  await f.query(''); await f.country('all'); assert.equal(f.cards().length, 12);
  f.language('en'); assert.deepEqual(f.node('library-countries').children.map((b) => b.textContent), ['All', 'Portugal', 'United Kingdom']);
  assert.deepEqual(f.writes, []); assert.deepEqual(f.outside, []);
});
