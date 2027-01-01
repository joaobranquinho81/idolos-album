'use strict';
// Real image, album-presentation and viewer modules; disposable DOM and storage.
// The JPEG marker fixtures test transport and mapping, not recognition of players.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const source = name => fs.readFileSync(path.join(root, 'src/js', name), 'utf8');
const jpeg = n => Buffer.from([255, 216, 255, 224, 0, 8, 84, 69, 83, 84, n, 0, 255, 217]).toString('base64');
const ticks = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

function fixture({ idolos = false, pictureOff = false, pictures = true } = {}) {   // pictures: a copy made with World Cup photographs
  const nodes = new Map(), pending = [], requests = [], writes = [], reads = [], historyCalls = [], focusCalls = [];
  let created = 0;
  const visible = new Set(['POR']), counts = { 'POR 15': 0, 'POR 16': 1, 'POR 17': 3 };
  function node(id) {
    if (nodes.has(id)) return nodes.get(id);
    const attrs = new Map(), classes = new Set(), children = new Map();
    const el = { id, hidden: id === 'viewer', dataset: {}, textContent: '', innerHTML: '', style: {}, isConnected: true, handlers: {},
      addEventListener(event, fn) { this.handlers[event] = fn; },
      getAttribute: name => attrs.get(name) ?? null,
      setAttribute: (name, value) => attrs.set(name, String(value)),
      removeAttribute: name => attrs.delete(name),
      classList: { toggle(name, on) { on ? classes.add(name) : classes.delete(name); }, contains: name => classes.has(name) },
      focus() { focusCalls.push(id); document.activeElement = el; },
      querySelector(selector) {
        if (id === 'sections') {
          const c = /data-code="([^"]+)"/.exec(selector)?.[1];
          return c && visible.has(c === '00' ? 'FWC' : c.split(' ')[0]) ? tile(c) : null;
        }
        if (selector === '.front-state') { if (!children.has(selector)) children.set(selector, { textContent: '' }); }
        return children.get(selector) || null;
      },
      querySelectorAll(selector) {
        return id === 'sections' && selector === '.slot' ? [...nodes.values()].filter(n => n.id.startsWith('tile:') &&
          visible.has(n.dataset.code === '00' ? 'FWC' : n.dataset.code.split(' ')[0])) : [];
      },
      insertBefore(image, fallback) { children.set('img', image); image.nextElementSibling = fallback; image.remove = () => children.delete('img'); },
      replaceChildren() { throw new Error('an arriving photograph must not replace the section buttons'); },
      parts: children,
      insertAdjacentHTML(where, html) {
        const key = html.startsWith('<b>') ? 'b' : '.minus';
        children.set(key, { textContent: html.replace(/<[^>]+>/g, ''), remove: () => children.delete(key) });
      }
    };
    Object.defineProperty(el, 'src', { get: () => attrs.get('src') || '', set: value => attrs.set('src', String(value)) });
    nodes.set(id, el); return el;
  }
  function tile(code) {
    const el = node('tile:' + code); el.dataset.code = code;
    if (!el.parts.has('.front-media')) {
      const media = node('media:' + code), fallback = node('fallback:' + code);
      fallback.hidden = false; media.parts.set('.front-fallback', fallback); el.parts.set('.front-media', media);
    }
    return el;
  }
  const document = { getElementById: node, visibilityState: 'visible', body: { children: [] }, addEventListener() {},
    createElement: tag => node(tag + ':' + (++created)), activeElement: null };
  for (let n = 1; n <= 20; n++) tile('POR ' + n);
  const context = vm.createContext({ console, document, URL, Response, Headers, AbortController, TextDecoder, atob,
    setTimeout, clearTimeout, CSS: { escape: s => s }, counts,
    fetch(url, options) { requests.push([url, options]); return new Promise(resolve => pending.push(resolve)); },
    localStorage: {
      getItem(key) { reads.push(key); return pictureOff && key === 'idolos-fronts-off' ? String(Date.now()) : null; },
      setItem(key, value) { writes.push([key, value]); }, removeItem(key) { writes.push([key, null]); }
    },
    history: { state: null, pushState(value) { this.state = value; historyCalls.push('push'); }, back() { historyCalls.push('back'); } },
    addEventListener() {}, renderCount: 0
  });
  const run = text => vm.runInContext(text, context);
  const load = name => run(source(name));
  load('00-base.js'); run(source('02-mundial.js').replace('{/*IMAGENS_MUNDIAL*/}', pictures ? '{version:"2026-12-31"}' : '{}'));   // as construir.py fills it
  run(`const SET = ${idolos ? "{sections:[{id:'cards',codes:['1']}],cards:{'1':{name:'Jogador de teste',club:'Clube inventado',file:'1.jpg'}}}" : 'worldCupSet()'};
    const COL={id:${JSON.stringify(idolos ? 'idolos' : 'mundial26')}};
    const ALL=SET.sections.flatMap(s=>s.codes), ORDER=new Map(ALL.map((c,i)=>[c,i]));
    const SECTION_OF=new Map(SET.sections.flatMap(s=>s.codes.map(c=>[c,s.id])));
    const CLUB_COLOURS={}, W=s=>s, held=c=>counts[c]||0, newest=new Set();
    const promisedTo=()=>'', freeSpares=c=>Math.max(0,held(c)-1), inDeal=()=>false;
    let SWAP=false, VIEW=false, canSave=true, state={open:{POR:true}}, pressTimer=null, longPressed=false;
    const endShot=()=>{}, showShot=()=>showPicture(pictureOf(vcode));`);
  load('07-bundles.js'); load('07-imagens.js'); load('14-desenhar.js'); load('20-janela-da-carta.js');
  run('render = () => { renderCount++; };');
  return { run, node, tile, visible, counts, requests, writes, reads, historyCalls, focusCalls, document,
    async respond(section, request = pending.shift()) {
      const codes = section === 'FWC' ? ['00', ...Array.from({ length: 19 }, (_, i) => 'FWC ' + (i + 1))]
        : Array.from({ length: 20 }, (_, i) => section + ' ' + (i + 1));
      request(new Response(JSON.stringify({ schema: 'wc26.front-bundle/1', collection: 'mundial26', version: '2026-12-31', section,
        images: Object.fromEntries(codes.map((c, i) => [c, jpeg(i + 1)])) }), { headers: { 'Content-Type': 'application/json' } }));
      await ticks();
    },
    takeRequest: () => pending.shift()
  };
}

test('opening Portugal requests one local bundle and paints the exact printed code without names', async () => {
  const f = fixture();
  assert.equal(f.run('pictureOf("POR 15")'), '');
  for (let n = 1; n <= 20; n++) f.run('pictureOf(' + JSON.stringify('POR ' + n) + ')');
  await ticks();
  assert.equal(f.requests.length, 1);
  assert.equal(f.requests[0][0], 'assets/wc26-bundles/POR.json');
  await f.respond('POR');
  assert.equal(f.run('pictureOf("POR 15")'), 'data:image/jpeg;base64,' + jpeg(15));
  const html = f.run('cardMarkup("POR 15",0)');
  assert.match(html, /data-card-front="POR 15"/);
  assert.match(html, /class="front-code">POR 15<\/span>/);
  assert.doesNotMatch(html, /front-player/);
  assert.deepEqual(f.writes, []);
});

test('the published edition, made without photographs, asks the site for nothing and still prints the code', async () => {
  const f = fixture({ pictures: false });
  for (let n = 1; n <= 20; n++) assert.equal(f.run('pictureOf(' + JSON.stringify('POR ' + n) + ')'), '');
  await ticks();
  assert.deepEqual(f.requests, []);
  const html = f.run('cardMarkup("POR 15",0)');
  assert.match(html, /class="front-code">POR 15<\/span>/);
  assert.doesNotMatch(html, /<img/);
});

test('a late Portugal response refreshes only the current viewer and never its counts or history', async () => {
  const f = fixture();
  f.run('openViewer("POR 15")'); await ticks(); const portugal = f.takeRequest();
  f.run('openViewer("BRA 3")'); await ticks(); const brazil = f.takeRequest();
  const before = JSON.stringify(f.counts), focusBefore = [...f.focusCalls];
  await f.respond('POR', portugal);
  assert.equal(f.node('vimg').getAttribute('src'), null);
  assert.match(f.node('vcap').textContent, /BRA 3/);
  await f.respond('BRA', brazil);
  assert.equal(f.node('vimg').src, 'data:image/jpeg;base64,' + jpeg(3));
  assert.equal(JSON.stringify(f.counts), before);
  assert.deepEqual(f.historyCalls, ['push']);
  assert.deepEqual(f.focusCalls, focusBefore);
  assert.deepEqual(f.writes, []);
});

test('a response for a closed section cannot reopen a closed viewer', async () => {
  const f = fixture();
  f.run('openViewer("POR 15")'); await ticks();
  f.run('closeViewer(true)'); f.visible.clear();
  await f.respond('POR');
  assert.equal(f.node('viewer').hidden, true);
  assert.equal(f.node('vimg').getAttribute('src'), null);
  assert.equal(f.run('renderCount'), 0);
  assert.deepEqual(f.writes, []);
});

test('a late photograph preserves the focused button, gesture target and duplicate controls', async () => {
  const f = fixture(), target = f.tile('POR 17');
  target.focus();
  f.run('updateTile(tileOf("POR 17"))');
  const badge = target.querySelector('b'), minus = target.querySelector('.minus');
  f.run('pictureOf("POR 15")'); await ticks(); await f.respond('POR');
  assert.equal(f.tile('POR 17'), target);
  assert.equal(f.document.activeElement, target);
  assert.equal(target.querySelector('b'), badge); assert.equal(target.querySelector('.minus'), minus);
  assert.equal(target.querySelector('.front-media').querySelector('img').src, 'data:image/jpeg;base64,' + jpeg(17));
  assert.equal(f.run('pictureRound'), 0); assert.equal(f.run('renderCount'), 0);
  assert.deepEqual(f.writes, []);
});

test('missing, owned and duplicate cards keep their photo while classes and exact counts change', async () => {
  const f = fixture(); f.run('pictureOf("POR 15")'); await ticks(); await f.respond('POR');
  for (const [code, n] of Object.entries(f.counts)) {
    const t = f.tile(code); f.run('updateTile(tileOf(' + JSON.stringify(code) + '))');
    assert.equal(t.classList.contains('have'), n > 0);
    assert.match(t.getAttribute('aria-label'), /com fotografia/);
    assert.equal(t.querySelector('b')?.textContent || '', n > 1 ? '×' + n : '');
  }
  f.run('openViewer("POR 15")'); assert.equal(f.node('viewer').classList.contains('front-owned'), false);
  f.counts['POR 15'] = 1; f.run('refreshViewerPicture()');
  assert.equal(f.node('viewer').classList.contains('front-owned'), true);
  assert.equal(f.node('vimg').src, 'data:image/jpeg;base64,' + jpeg(15));
  assert.deepEqual(f.writes, []);
});

test('World Cup ignores the remembered absence of Idolos images and never probes that folder', async () => {
  const f = fixture({ pictureOff: true });
  f.run('pictureOf("POR 15")'); await ticks(); await f.respond('POR');
  assert.match(f.run('pictureOf("POR 15")'), /^data:image\/jpeg;/);
  assert.equal(f.reads.includes('idolos-fronts-off'), false);
  assert.equal(f.requests.some(([url]) => url.includes('idolos-fronts')), false);
});

test('both grid and viewer reveal a fallback when the same JPEG fails twice', async () => {
  const f = fixture(); f.run('pictureOf("POR 15")'); await ticks(); await f.respond('POR');
  f.run('openViewer("POR 15")');
  f.node('grid-image').src = f.node('vimg').src;
  f.run('var failures=[]; pictureFailed($("grid-image"),"POR 15",()=>failures.push("grid"));');
  f.run('pictureFailed($("vimg"),"POR 15",()=>{failures.push("viewer");showPicture("");});');
  assert.deepEqual(JSON.parse(f.run('JSON.stringify(failures)')), ['grid', 'viewer']);
  assert.equal(f.node('vimg').hidden, true); assert.equal(f.node('vnone').hidden, false);
  assert.equal(f.requests.length, 1); assert.deepEqual(f.writes, []);
});

test('an error from a different old image cannot hide the current photograph', async () => {
  const f = fixture(); f.run('pictureOf("POR 15")'); await ticks(); await f.respond('POR');
  f.node('old-image').src = 'data:image/jpeg;base64,' + jpeg(1);
  f.run('var hiddenOld=false; pictureFailed($("old-image"),"POR 15",()=>{hiddenOld=true;});');
  assert.equal(f.run('hiddenOld'), false);
  assert.equal(f.run('pictureOf("POR 15")'), 'data:image/jpeg;base64,' + jpeg(15));
});

test('the existing Idolos photograph path and label remain available', () => {
  const f = fixture({ idolos: true });
  assert.equal(f.run('pictureOf("1")'), 'assets/idolos-fronts/1.jpg');
  assert.equal(f.run('cardLabel("1")'), 'Jogador de teste · Clube inventado');
  assert.match(f.run('cardMarkup("1",0)'), /src="assets\/idolos-fronts\/1.jpg"/);
  assert.equal(f.requests.length, 0); assert.deepEqual(f.writes, []);
});

test('the existing missing/owned image CSS applies to both grid and viewer', () => {
  const css = fs.readFileSync(path.join(root, 'src/css/estilo.css'), 'utf8');
  for (const selector of ['.slot.front-card:not(.have) .front-media img', '#viewer:not(.front-owned) #vimg']) {
    const rule = css.slice(css.indexOf(selector)).split('}')[0];
    assert.match(rule, /filter:\s*grayscale\(1\)/); assert.match(rule, /opacity:\s*\.35/);
  }
  for (const selector of ['.slot.front-card.have .front-media img', '#viewer.front-owned #vimg']) {
    const rule = css.slice(css.indexOf(selector)).split('}')[0];
    assert.match(rule, /filter:\s*none/); assert.match(rule, /opacity:\s*1/);
  }
});
