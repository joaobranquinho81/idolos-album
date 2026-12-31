'use strict';
// The actual v2 catalogue, parser, import and input modules, with disposable storage/DOM.
// No published browser test is edited or replaced by this component suite.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..'), src = path.join(root, 'src/js');
const template = JSON.parse(fs.readFileSync(path.join(root, 'app/catalogue-template.json'), 'utf8'));
const CATS = 'colecoes-catalogos-v1', CHOICE = 'colecao-aberta';
const clone = (x) => JSON.parse(JSON.stringify(x));
const decode = (s) => String(s).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const source = (name) => fs.readFileSync(path.join(src, name), 'utf8');
function fixture(options = {}) {
  const def = options.definition === undefined ? clone(template) : options.definition;
  const values = new Map(Object.entries({ ...(def ? { [CATS]: JSON.stringify([def]), [CHOICE]: def.id } : {}), ...(options.seed || {}) }));
  const nodes = new Map(), handlers = new Map(), viewed = [], teams = [], writes = [];
  let failure, paused, queue = Promise.resolve(), reloads = 0;
  const handler = (id, event, fn) => handlers.set(id + ':' + event, fn);
  function node(id) {
    if (!nodes.has(id)) {
      const n = { id, value: '', innerHTML: '', textContent: '', files: [], dataset: {}, style: {}, hidden: false, disabled: false,
        addEventListener: (event, fn) => handler(id, event, fn),
        removeEventListener() {}, setAttribute(name, value) { this[name] = String(value); },
        getAttribute(name) { return this[name] ?? null; }, hasAttribute(name) { return this[name] !== undefined; },
        querySelector(selector) { return selector === 'button' ? this.querySelectorAll(selector)[0] || null : node(id + ':' + selector); },
        querySelectorAll(selector) {
          if (selector !== 'button') return [];
          return [...this.innerHTML.matchAll(/<button\b([^>]*)>/g)].map((m) => {
            const dataset = Object.fromEntries([...m[1].matchAll(/data-([a-z]+)="([^"]*)"/g)].map((a) => [a[1], decode(a[2])]));
            const b = { dataset, closest: () => b, click: () => handlers.get(id + ':click')?.({ target: b }) };
            return b;
          });
        },
        closest: () => node(id + ':parent'), scrollIntoView() {}, focus() {}, blur() {}, showModal() {}, close() {},
        classList: { add() {}, remove() {}, toggle() {} }
      };
      nodes.set(id, n);
    }
    return nodes.get(id);
  }
  const localStorage = {
    get length() { return values.size; }, key: (i) => [...values.keys()][i] ?? null,
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem(key, value) { if (failure) failure(key, String(value)); writes.push([key, String(value)]); values.set(key, String(value)); },
    removeItem(key) { if (failure) failure(key, null); writes.push([key, null]); values.delete(key); }
  };
  const locks = options.noLocks ? undefined : { request(...args) {
    const fn = args[args.length - 1], gate = paused; paused = null;
    const result = queue.then(async () => { if (gate) await gate; return fn(); });
    queue = result.catch(() => {}); return result;
  } };
  const context = vm.createContext({
    console, URL, URLSearchParams, TextEncoder, TextDecoder, Uint8Array, File, Blob, AbortController,
    localStorage, navigator: { locks }, setTimeout: () => 1, clearTimeout() {},
    location: { origin: 'https://album.example.org', pathname: '/app/', hash: options.hash || '', reload() { reloads++; } },
    document: { getElementById: node, querySelectorAll: () => [], documentElement: {}, createTreeWalker: () => ({ nextNode: () => null }), addEventListener: (event, fn) => handler('document', event, fn) },
    NodeFilter: { SHOW_ELEMENT: 1, SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 },
    addEventListener: (event, fn) => handler('window', event, fn),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    fetch() { throw new Error('network must not be used in these catalogue checks'); },
    viewed, teams
  });
  context.window = context;
  const run = (code) => vm.runInContext(code, context);
  for (const name of ['00-base.js', '00-config.js', '01-numeros.js', '02-catalogos.js', '02-idolos.js', '02-mundial.js', '03-colecoes.js', '04-cartas-ou-cromos.js', '05-transacoes.js']) {
    let code = source(name);
    if (name === '00-config.js' && options.sync) code = code.replace('sync: false', 'sync: true');
    if (name === '02-idolos.js') code = code.replace('{/*CARTAS*/}', fs.readFileSync(path.join(root, 'src/dados/idolos.json'), 'utf8'));
    run(code);
  }
  run('let state = {lang:"pt", q:"", friend:"", fm:"spares", dget:"", dgive:"", para:""}; function render(){} function save(){} function tileOf(){return null;} function dealChanged(){} function clearDeal(){state.dget="";state.dgive="";} function setDeal(side,codes){state[side==="get"?"dget":"dgive"]=writeCodes(codes);} function addToDeal(side,codes){setDeal(side,codes);} function openViewer(c){viewed.push(c);} function openTeam(c){teams.push(c);}');
  for (const name of ['06-album.js', '07-bundles.js', '07-imagens.js', '08-ler-listas.js', '09-prometidas.js', '11-codigos-qr.js', '13-partilhar.js', '15-colecoes.js', '15-importar-catalogo.js', '16-copia.js', '18-escrever.js']) run(source(name));
  run('MOVES=readStoredMoves(); applyMoves(); loadPromises(); canSave=true;');
  const json = (expression) => JSON.parse(run('JSON.stringify(' + expression + ')'));
  const event = (id, name = 'click', details = {}) => handlers.get(id + ':' + name)?.({ target: node(id), preventDefault() {}, ...details });
  return {
    node, localStorage, values, writes, run, json, event, viewed, teams,
    get reloads() { return reloads; },
    fail(fn) { failure = fn; },
    pauseLock() { let release; paused = new Promise((resolve) => { release = resolve; }); return release; },
    async choose(body = template) {
      const text = typeof body === 'string' ? body : JSON.stringify(body);
      node('catfile').files = [{ size: Buffer.byteLength(text), text: async () => text }]; node('catfile').value = 'catalogue-template.json';
      await event('catfile', 'change'); return node('catreview').innerHTML;
    },
    confirm: () => run('confirmCatalogue(document.getElementById("catconfirm"))'),
    type(text) { node('quickadd').value = text; event('quickadd', 'input'); return event('quickform', 'submit'); },
    lookup(text) { node('q').value = text; event('q', 'input'); return node('qout').innerHTML; },
    snapshot() { return Object.fromEntries(values); },
    inventory() { return Object.fromEntries([...values].filter(([key]) => /-moves$|-prometidas$/.test(key))); }
  };
}
const quote = JSON.stringify;
const tick = async () => { for (let n = 0; n < 8; n++) await Promise.resolve(); };

test('the fictional template keeps exact codes, source precision and base/optional totals', () => {
  const f = fixture();
  assert.deepEqual(f.json('({id:COL.id,store:COL.store,base:COL.baseTotal,optional:COL.optionalTotal,total:COL.total})'), { id: template.id, store: 'colecao-' + template.id, base: 4, optional: 2, total: 6 });
  assert.deepEqual(f.json('ALL'), ['00', 'F1', 'POR 15', 'A/B 2', 'AU-1', '1P']);
  assert.equal(f.run('Catalogues.releaseLabel(COL.definition)'), 'Data desconhecida');
  assert.equal(f.run('SET.sections.find(s=>s.id==="extras").note'), 'opcional');
});

test('printed POR 15 wins the Mundial heuristic; commas and unambiguous spaces preserve all three codes', () => {
  const f = fixture();
  for (const text of ['POR 15', '00, AU-1, POR 15', '00 AU-1 POR 15']) {
    const want = text === 'POR 15' ? ['POR 15'] : ['00', 'AU-1', 'POR 15'];
    assert.deepEqual(f.json('readCodes(' + quote(text) + ',true).codes'), want);
    assert.equal(f.run('otherCollection(' + quote(text) + ')'), '');
  }
  assert.deepEqual(f.json('readCodes("AU-99",true).codes'), []);
  assert.deepEqual(f.json('readCodes("AU-99",true).unknown'), ['AU-99']);
});

test('an exact active code also wins another collection title, without weakening foreign markers', () => {
  const d = clone(template); d.cards.push({ code: 'Mundial 2026', section: 'base', name: 'Exemplo' });
  const f = fixture({ definition: d });
  assert.equal(f.run('otherCollection("Mundial 2026")'), '');
  assert.match(f.run('otherCollection("MUNDIAL26-LISTA AA== AA==")'), /outra coleção/);
  assert.match(f.run('otherCollection(COL.mark+' + quote('\nIDOLOS-TROCA\nRecebes: 00') + ')'), /outra coleção/);
});

test('ambiguous segmentation is refused; quotes or semicolons disambiguate without guessing', () => {
  const d = clone(template); d.cards = ['A', 'A B', 'B C', 'C'].map((code) => ({ code, section: 'base' })); d.sections = [d.sections[0]];
  const f = fixture({ definition: d });
  assert.deepEqual(f.json('readCodes("A B C",true).codes'), []);
  assert.match(f.json('readCodes("A B C",true).unknown')[0], /ambígua/);
  assert.deepEqual(f.json('readCodes("A B; C",true).codes'), ['A B', 'C']);
  assert.deepEqual(f.json('readCodes(\'"A" "B C"\',true).codes'), ['A', 'B C']);
});

test('exact case-sensitive codes beat ambiguous aliases, and punctuation round-trips', () => {
  const d = clone(template); d.cards.push(...['ab', 'AB', 'A;B', '"Q"', 'A,B', '2 ×3'].map((code) => ({ code, section: 'base' })));
  const f = fixture({ definition: d });
  assert.equal(f.run('SET.exactCode("ab")'), 'ab'); assert.equal(f.run('SET.exactCode("Ab")'), null);
  assert.deepEqual(f.json('readCodes(writeCodes(ALL),true).codes'), f.json('ALL'));
});

test('same-id imports reject changed identity, removed/reassigned codes and reused revisions', () => {
  const f = fixture();
  for (const mutate of [d => { d.edition = 'outra'; }, d => { d.market = 'outro'; }, d => { d.cards = d.cards.filter(c => c.code !== '00'); }, d => { d.cards[0].section = 'extras'; }, d => { d.sections[0].kind = 'optional'; }]) {
    const d = clone(template); d.revision = 2; mutate(d);
    assert.equal(f.run('Catalogues.plan(' + quote(d) + ',[COL.definition],[]).ok'), false);
  }
  const changed = clone(template); changed.cards[0].name = 'Nome corrigido';
  assert.equal(f.run('Catalogues.plan(' + quote(changed) + ',[COL.definition],[]).ok'), false);
  changed.revision = 2;
  assert.equal(f.run('Catalogues.plan(' + quote(changed) + ',[COL.definition],[]).ok'), true);
});

test('validator rejects empty titles, duplicate codes, dangerous links and prototype fields', () => {
  const f = fixture();
  const bad = [];
  let d = clone(template); d.title = '   '; bad.push(d);
  d = clone(template); d.cards.push(clone(d.cards[0])); bad.push(d);
  for (const url of ['javascript:alert(1)', 'data:text/html,x', 'https://user:password@example.com', 'https://localhost/x']) { d = clone(template); d.source.url = url; bad.push(d); }
  d = clone(template); d.cards[0].image = { status: 'provided', url: 'data:image/svg+xml,<svg onload=alert(1)>' }; bad.push(d);
  d = clone(template); d.cards[0].code = '__proto__'; bad.push(d);
  d = JSON.parse(JSON.stringify(template).replace('"revision":1', '"revision":1,"__proto__":{}')); bad.push(d);
  for (const value of bad) assert.equal(f.run('Catalogues.validate(' + quote(value) + ').ok'), false);
  assert.equal(f.run('Catalogues.parse("{broken").ok'), false);
});

test('duplicate catalogue identity under a new id is refused while identical re-import is a no-op', async () => {
  const f = fixture(), before = f.snapshot();
  const duplicate = clone(template); duplicate.id = 'cat_otheridentity';
  assert.match(await f.choose(duplicate), /outro identificador/); assert.equal(f.run('catalogueReview'), null);
  assert.match(await f.choose(template), /mesma revisão/); await f.confirm();
  assert.deepEqual(f.snapshot(), before); assert.equal(f.reloads, 0);
});

test('successful import writes definition and active id only; existing inventories and names stay byte-identical', async () => {
  const seed = { 'idolos-album-moves': '[{"id":"a","add":{"5":2}}]', 'idolos-album-prometidas': '[{"who":"Ana","code":"5","n":1}]' };
  const f = fixture({ definition: null, seed }), before = f.inventory();
  assert.match(await f.choose(), /4 de base \+ 2 opcionais/);
  assert.equal(f.localStorage.getItem(CATS), null);
  await f.confirm();
  assert.equal(f.reloads, 1); assert.equal(f.localStorage.getItem(CHOICE), template.id);
  assert.equal(JSON.parse(f.localStorage.getItem(CATS))[0].id, template.id);
  assert.deepEqual(f.inventory(), before);
});

test('file chooser resets after success, malformed/oversized files and rejected reads', async () => {
  const f = fixture({ definition: null });
  await f.choose(); assert.equal(f.node('catfile').value, '');
  await f.choose('{broken'); assert.equal(f.node('catfile').value, ''); assert.equal(f.run('catalogueReview'), null);
  f.node('catfile').files = [{ size: 3 * 1024 * 1024, text: () => { throw new Error('must not read'); } }]; f.node('catfile').value = 'same.json';
  await f.event('catfile', 'change'); assert.equal(f.node('catfile').value, ''); assert.match(f.node('catreview').innerHTML, /2 MB/);
  f.node('catfile').files = [{ size: 1, text: async () => { throw new Error('read failed'); } }]; f.node('catfile').value = 'same.json';
  await f.event('catfile', 'change'); assert.equal(f.node('catfile').value, '');
  await f.choose(); assert.ok(f.run('catalogueReview')); // same named file can be retried after correction
});

test('cancelled delayed file reads cannot recreate a discarded review', async () => {
  const f = fixture({ definition: null }); let complete;
  f.node('catfile').files = [{ size: 100, text: () => new Promise(resolve => { complete = resolve; }) }];
  const reading = f.event('catfile', 'change'); await tick(); f.run('clearCatalogueReview()'); complete(JSON.stringify(template)); await reading;
  assert.equal(f.run('catalogueReview'), null); assert.equal(f.node('catreview').innerHTML, '');
});

test('a stored move/promise or registry change after review refuses commit and requests a new review', async () => {
  for (const key of ['colecao-' + template.id + '-moves', 'colecao-' + template.id + '-prometidas', CATS]) {
    const f = fixture({ definition: null }); await f.choose();
    const value = key === CATS ? '[]' : '[{"new":"entry"}]'; f.localStorage.setItem(key, value);
    const before = f.snapshot(); await f.confirm();
    assert.equal(f.reloads, 0); assert.deepEqual(f.snapshot(), before); assert.match(f.node('catreview').innerHTML, /mudou desde a revisão/);
  }
});

test('a tap made while the import waits for its lock blocks commit without losing that tap', async () => {
  const f = fixture({ definition: null }); await f.choose(); const release = f.pauseLock();
  const committing = f.confirm(); await tick(); f.run('TAP["5"]=1'); release(); await committing;
  assert.equal(f.localStorage.getItem(CATS), null); assert.equal(f.run('TAP["5"]'), 1); assert.equal(f.reloads, 0);
  assert.match(f.node('catreview').innerHTML, /novos toques/);
});

test('failed tap settlement stops import and leaves the pending card available for retry', async () => {
  const f = fixture({ definition: null }); await f.choose(); f.run('TAP["5"]=1');
  f.fail((key) => { if (key === 'idolos-album-moves') throw new Error('quota'); });
  await f.confirm(); assert.equal(f.localStorage.getItem(CATS), null); assert.equal(f.run('TAP["5"]'), 1);
  assert.match(f.node('catreview').innerHTML, /por guardar/);
});

test('quota failure on final choice rolls the registry back and preserves unrelated data', async () => {
  const f = fixture({ definition: null, seed: { important: 'keep' } }); await f.choose(); const before = f.snapshot();
  f.fail((key) => { if (key === CHOICE) throw new Error('quota'); });
  await f.confirm(); assert.deepEqual(f.snapshot(), before); assert.equal(f.reloads, 0);
  assert.match(f.node('catreview').innerHTML, /espaço|guardar/);
});

test('without Web Locks the import explains the limitation and writes nothing', async () => {
  const f = fixture({ definition: null, noLocks: true }); await f.choose(); const before = f.snapshot();
  await f.confirm(); assert.deepEqual(f.snapshot(), before); assert.match(f.node('catreview').innerHTML, /atualiza este navegador/);
});

test('source/name HTML is escaped and provided image references remain metadata without fetches', async () => {
  const d = clone(template); d.title = '<img src=x onerror=alert(1)>'; d.cards[0].name = '<b>Gonçalo Fictício</b>'; d.source.label = '<svg onload=alert(1)>';
  d.cards[0].image = { status: 'provided', url: 'https://images.example.org/user-supplied.png' };
  const f = fixture({ definition: null }); await f.choose(d);
  const html = f.node('catreview').innerHTML;
  assert.ok(html.includes('&lt;img')); assert.ok(html.includes('&lt;svg')); assert.ok(!html.includes('<img')); assert.ok(!html.includes('<svg'));
  assert.match(html, /não carregam essas imagens/);
  const open = fixture({ definition: d }); assert.ok(open.json('Object.values(SET.cards)').every(card => !card.file));
  const out = open.lookup('goncalo'); assert.ok(out.includes('&lt;b&gt;')); assert.ok(!out.includes('<b>Gonçalo'));
});

test('quick entry saves exact 00/AU-1/POR 15 codes and refuses an invalid code', async () => {
  const f = fixture(); await f.type('00 AU-1 POR 15');
  assert.deepEqual(f.json('OWNED'), { '00': 1, 'AU-1': 1, 'POR 15': 1 });
  const before = f.inventory(); await f.type('AU-99'); assert.deepEqual(f.inventory(), before);
  assert.match(f.node('live').textContent, /AU-99/);
});

test('imported search keeps accents/prefixes and both input paths without inventory writes', async () => {
  const d = clone(template); d.cards[0].name = 'Gonçalo Fictício'; d.cards[1].name = 'Gonçalo Outro';
  const f = fixture({ definition: d }), before = f.inventory();
  assert.equal(f.lookup('GONÇALO FICTÍCIO'), f.lookup('goncalo ficticio'));
  assert.match(f.lookup('gon fic'), /Gonçalo Fictício/);
  await f.type('goncalo ficticio'); assert.deepEqual(f.viewed, ['00']);
  await f.type('goncalo'); assert.deepEqual(f.viewed, ['00']); assert.match(f.node('live').textContent, /Toca/);
  assert.deepEqual(f.inventory(), before);
});

test('Ídolos name search and Enter still open matching cards without adding; Mundial has no names', async () => {
  const f = fixture({ definition: null }), before = f.inventory();
  assert.match(f.lookup('aurs'), /Fredrik Aursnes/);
  assert.equal(f.lookup('GONÇALO INÁCIO'), f.lookup('goncalo inacio'));
  await f.type('alexander bah'); assert.deepEqual(f.viewed, ['59']);
  await f.type('aursnes'); assert.deepEqual(f.viewed, ['59']); assert.match(f.node('live').textContent, /Toca/);
  assert.deepEqual(f.inventory(), before);
  const w = fixture({ definition: null, seed: { [CHOICE]: 'mundial26' } });
  assert.deepEqual(w.json('namesFor("aursnes")'), []); assert.equal(w.run('SET.cards'), undefined);
  await w.type('Portugal'); assert.deepEqual(w.teams, ['POR']); assert.deepEqual(w.inventory(), {});
});

test('collection-specific placeholders use actual codes and label base/optional totals', () => {
  const f = fixture(); f.run('dressPage()');
  assert.ok(f.node('quickadd').placeholder.includes('00')); assert.ok(f.node('q').placeholder.includes('POR 15'));
  assert.equal(f.node('pcodes').placeholder, f.node('quickadd').placeholder);
  assert.match(f.node('rsttext').placeholder, /CATDEMOEXACTCODESR1-COPIA/);
  assert.match(f.node('catalogue-info').textContent, /4 de base \+ 2 opcionais/);
});

test('catalogue text copies retain identity, exact codes and quantities and reject other revisions', () => {
  const f = fixture(); f.run('OWNED={"00":2,"AU-1":1,"POR 15":3};');
  const text = f.run('copyLine(held)'); assert.match(text, /CATDEMOEXACTCODESR1-COPIA/);
  assert.equal(f.run('otherCollection(' + quote(text) + ')'), '');
  const body = text.slice(text.indexOf('cópia:') + 'cópia:'.length);
  assert.deepEqual(f.json('SET.readCopyBody(' + quote(body) + ').target'), { '00': 2, 'POR 15': 3, 'AU-1': 1 });
  assert.deepEqual(f.json('parseCopy(' + quote(text) + ').target'), { '00': 2, 'POR 15': 3, 'AU-1': 1 });
  assert.match(f.run('otherCollection(' + quote(text.replace('R1-COPIA', 'R2-COPIA')) + ')'), /outra coleção ou revisão/);
  assert.match(f.run('otherCollection(' + quote(template.title + ' · cópia: 00') + ')'), /identificador/);
});

test('catalogue QR/list text uses printed codes plus identity and leaks no promise/player names', () => {
  const key = 'colecao-' + template.id;
  const f = fixture({ seed: { [key + '-moves']: JSON.stringify([{ id: 'a', add: { '00': 3, 'AU-1': 2, 'POR 15': 1 } }]), [key + '-prometidas']: JSON.stringify([{ who: 'Pessoa Secreta', code: '00', n: 1 }]) } });
  const text = f.run('packList()'); assert.match(text, /CATDEMOEXACTCODESR1-LISTA/);
  assert.ok(text.includes('"00"')); assert.ok(text.includes('"AU-1"')); assert.ok(!text.includes('Pessoa Secreta')); assert.ok(!text.includes('Autógrafo fictício'));
  const g = fixture(); assert.equal(g.run('otherCollection(' + quote(text) + ')'), '');
  assert.deepEqual(g.json('[...readFriend(' + quote(text) + ',"spares").spares]'), ['00', 'AU-1']);
  assert.deepEqual(g.json('readFriend(' + quote(text) + ',"spares").unknown'), []);
  g.run('takeText(' + quote(text) + ')'); assert.equal(g.run('state.friend'), text); assert.deepEqual(g.inventory(), {});
  assert.match(g.run('otherCollection(' + quote(text.replace('R1-LISTA', 'R2-LISTA')) + ')'), /outra coleção/);
});

test('catalogue receipts round-trip spaced codes; invalid codes refuse the whole receipt', () => {
  const f = fixture();
  const text = f.run('receiptText({"00":1,"POR 15":2},{"AU-1":1})');
  assert.deepEqual(f.json('readReceipt(' + quote(text) + ')'), { get: ['AU-1'], give: ['00', 'POR 15', 'POR 15'] });
  const bad = 'Recebes: "00"; "AU-99"\nDás: "POR 15"\n' + f.run('COL.mark');
  f.run('takeText(' + quote(bad) + ')'); assert.match(f.node('qrstatus').textContent, /não pertencem/);
  assert.equal(f.run('state.dget'), ''); assert.equal(f.run('state.dgive'), ''); assert.deepEqual(f.inventory(), {});
});

test('catalogue link identity is serialized, unresolved links never become a live Ídolos view', async () => {
  const f = fixture({ sync: true });
  assert.equal(f.run('linkTail(COL)'), '&c=' + template.id + '&r=1'); assert.equal(f.run('SYNC'), '');
  assert.equal(f.run('collectionOfLink("#ver=abc&c='+template.id+'&r=2")'), null);
  await f.event('sharebtn'); assert.equal(f.localStorage.getItem('colecao-' + template.id + '-moves-share'), null);
  const unknown = fixture({ definition: null, sync: true, hash: '#ver=123456789012345678901234&c=cat_unknownedition&r=1' });
  assert.equal(unknown.run('SYNC'), ''); unknown.run('dressPage()'); assert.match(unknown.node('catalogue-info').textContent, /link familiar/);
  const built = fixture({ definition: null, sync: true }); assert.equal(built.run('SYNC'), 'https://album.example.org');
});

test('registry corruption refuses review without replacing the unreadable original', async () => {
  const f = fixture({ definition: null, seed: { [CATS]: '{corrupt' } });
  assert.match(await f.choose(), /não podem ser lidos/); assert.equal(f.run('catalogueReview'), null);
  assert.equal(f.localStorage.getItem(CATS), '{corrupt'); assert.equal(f.reloads, 0);
});

test('a marker-shaped printed code wins literally and round-trips quoted, while foreign receipts still fail', async () => {
  const d = clone(template); d.cards.push(...['IDOLOS-TROCA', 'cópia: 00', 'CATDEMOEXACTCODESR1-TROCA'].map(code => ({ code, section: 'base', name: 'Código fictício' })));
  const f = fixture({ definition: d }); await f.type('IDOLOS-TROCA');
  assert.deepEqual(f.json('OWNED'), { 'IDOLOS-TROCA': 1 });
  const before = f.inventory(); await f.type('IDOLOS-TROCA\nRecebes: 00');
  assert.deepEqual(f.inventory(), before); assert.match(f.node('live').textContent, /outra coleção/);
  f.run('OWNED["IDOLOS-TROCA"]=2'); const text = f.run('packList()');
  assert.equal(f.run('otherCollection(' + quote(text) + ')'), '');
  assert.deepEqual(f.json('[...readFriend(' + quote(text) + ',"spares").spares]'), ['IDOLOS-TROCA']);
  assert.equal(f.run('otherCollection(copyLine(held))'), '');
  assert.equal(f.run('notNewCards(\'"IDOLOS-TROCA"\')'), '');
  await f.type('cópia: 00'); await f.type('CATDEMOEXACTCODESR1-TROCA');
  assert.equal(f.run('held("cópia: 00")'), 1); assert.equal(f.run('held("CATDEMOEXACTCODESR1-TROCA")'), 1);
  const plan = f.json('parseCopy(copyLine(held))');
  assert.equal(plan.refuse, undefined); assert.deepEqual(plan.target, f.json('OWNED'));
});
