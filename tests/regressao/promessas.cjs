'use strict';
// Actual source modules in isolated contexts; no user profile, publication or browser-test substitutions.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '../..');
const MK = 'idolos-album-moves', PK = 'idolos-album-prometidas', JK = 'colecoes-gravacao-pendente-v1';

function sharedState() {
  const data = new Map(); let queue = Promise.resolve();
  return { data, locks: { request(name, fn) {
    assert.equal(name, 'colecoes-write-v1');
    const next = queue.then(fn); queue = next.catch(() => {}); return next;
  } } };
}
function fixture(shared = sharedState(), { locks = true } = {}) {
  const nodes = new Map(), events = new Map(), writes = [], receipts = [];
  let failure = null;
  const node = (id) => {
    if (!nodes.has(id)) nodes.set(id, { id, value: '', innerHTML: '', textContent: '', hidden: false, disabled: false, handlers: {},
      addEventListener(event, fn) { this.handlers[event] = fn; }, querySelector() { return node(id + ':child'); }, querySelectorAll() { return []; },
      scrollIntoView() {}, focus() {}, insertAdjacentHTML(_, text) { this.innerHTML = text + this.innerHTML; } });
    return nodes.get(id);
  };
  const storage = { getItem: (key) => shared.data.has(key) ? shared.data.get(key) : null,
    setItem(key, value) { value = String(value); writes.push(['set', key, value]); if (failure?.('set', key, value)) throw new Error('QuotaExceededError'); shared.data.set(key, value); },
    removeItem(key) { writes.push(['remove', key]); if (failure?.('remove', key)) throw new Error('QuotaExceededError'); shared.data.delete(key); } };
  const context = vm.createContext({ console, localStorage: storage, navigator: locks ? { locks: shared.locks } : {},
    document: { getElementById: node, addEventListener() {} }, addEventListener: (name, fn) => events.set(name, fn),
    setTimeout: () => 1, clearTimeout() {}, captureReceipt: (add, remove) => { receipts.push(JSON.parse(JSON.stringify({ add, remove }))); return JSON.stringify({ add, remove }); } });
  const run = (code) => vm.runInContext(code, context);
  const source = (name) => fs.readFileSync(path.join(ROOT, 'src/js', name), 'utf8');
  run(source('00-base.js'));
  run(`const COL={id:'idolos', title:'Ídolos', store:'idolos-album', mark:'IDOLOS'}, ALL=['1','2','3','4'];
    const ORDER=new Map(ALL.map((c,i)=>[c,i])), W=x=>x, isAuto=()=>false, byOrder=(a,b)=>Number(a)-Number(b);
    let VIEW=false, state={dget:'',dgive:'',para:'',friend:'',fm:'spares',lang:'pt'};
    const movesKey=c=>c.store+'-moves', promisesKey=c=>c.store+'-prometidas';
    const schedulePush=()=>{}, render=()=>{}, save=()=>{}, scheduleRender=()=>{}, updateTile=()=>{};
    const readCodes=s=>({codes:s.trim()?s.trim().split(/\\s+/):[],unknown:[]}), writeCodes=cs=>cs.join(' ');
    const receiptText=(a,r)=>captureReceipt(a,r), drawQr=()=>{}, otherCollection=()=>false, textOutsideCodes=s=>s, spell=c=>JSON.stringify(c);
    const SET={readCopyBody:s=>{const target={};for(const c of s.trim().split(/\\s+/))if(c)target[c]=(target[c]||0)+1;return{target,bad:[]};}};`);
  for (const f of ['05-transacoes.js', '06-album.js', '09-prometidas.js', '10-trocar.js', '16-copia.js', '19-tocar.js']) run(source(f));
  const plain = (expression) => JSON.parse(run('JSON.stringify(' + expression + ')'));
  const refresh = () => run('MOVES=readStoredMoves();applyMoves();loadPromises();canSave=true;');
  function seed(owned = { 1: 3 }, promises = []) {
    shared.data.set(MK, JSON.stringify([{ id: 'initial', at: '2026-12-31T10:00:00.000Z', type: 'typed', add: owned, remove: {}, undone: false }]));
    shared.data.set(PK, JSON.stringify(promises)); refresh();
  }
  return { run, plain, node, shared, writes, receipts, events, seed, refresh, fail: (fn) => { failure = fn; },
    form(who, codes) { node('pwho').value = who; node('pcodes').value = codes; return node('pform').handlers.submit({ preventDefault() {} }); },
    swap(who = 'Rui', give = '1', get = '2') { run(`state.para=${JSON.stringify(who)};state.dgive=${JSON.stringify(give)};state.dget=${JSON.stringify(get)};startSwap();`); },
    copy(text = 'Ídolos cópia: 1') { node('rsttext').value = text; run('showRestore()'); },
    stored() { return JSON.parse(shared.data.get(MK)); }, promises() { return JSON.parse(shared.data.get(PK)); } };
}

test('two tabs before any storage event keep both distinct promises', async () => {
  const shared = sharedState(), a = fixture(shared), b = fixture(shared); a.seed({ 1: 4 }); b.refresh();
  await Promise.all([a.form('Rui', '1'), b.form('Ana', '1')]);
  assert.deepEqual(a.promises(), [{ who: 'Rui', code: '1', n: 1 }, { who: 'Ana', code: '1', n: 1 }]);
  assert.equal(a.stored().length, 1);
});
test('stale second tab cannot overbook or erase the first reservation', async () => {
  const shared = sharedState(), a = fixture(shared), b = fixture(shared); a.seed({ 1: 3 }); b.refresh();
  await a.form('Rui', '1 1'); await b.form('Ana', '1 1');
  assert.deepEqual(a.promises(), [{ who: 'Rui', code: '1', n: 2 }]);
  assert.match(b.node('pmsg').textContent, /Sem repetidas livres: 1/);
});
test('cancellation reads current storage and preserves another person added in a different tab', async () => {
  const shared = sharedState(), a = fixture(shared), b = fixture(shared); a.seed({ 1: 4 }, [{ who: 'Rui', code: '1', n: 1 }]); b.refresh();
  await b.form('Ana', '1'); await a.run("endPromise('Rui', {'1':Infinity})");
  assert.deepEqual(a.promises(), [{ who: 'Ana', code: '1', n: 1 }]);
  await a.run("endPromise('Ana', {'1':Infinity})"); assert.equal(shared.data.get(PK), '[]');
});
test('a changed saved ledger is consulted before accepting a promise', async () => {
  const f = fixture(); f.seed({ 1: 3 });
  const next = f.stored(); next.push({ id: 'other', at: '2026-12-31T11:00:00Z', add: {}, remove: { 1: 2 } }); f.shared.data.set(MK, JSON.stringify(next));
  await f.form('Rui', '1'); assert.deepEqual(f.promises(), []); assert.match(f.node('pmsg').textContent, /Sem repetidas livres/);
});
test('quota during promise handover rolls the ledger back; safe retry records exactly one swap', async () => {
  const f = fixture(); f.seed({ 1: 2 }, [{ who: 'Rui', code: '1', n: 1 }]); f.swap();
  const before = new Map(f.shared.data); f.fail((op, key) => op === 'set' && key === PK);
  assert.equal(await f.run('confirmSwap()'), false);
  assert.deepEqual(f.shared.data, before); assert.equal(f.run('canSave'), true); assert.ok(!/Troca feita/.test(f.node('swapout').innerHTML));
  assert.equal(f.receipts.length, 0); assert.deepEqual(f.plain('OWNED'), { 1: 2 });
  f.fail(null); assert.equal(await f.run('confirmSwap()'), true);
  assert.deepEqual(f.plain('OWNED'), { 1: 1, 2: 1 }); assert.equal(f.shared.data.get(PK), '[]');
  assert.equal(f.stored().filter(m => m.type === 'swap').length, 1); assert.equal(f.receipts.length, 1);
  const move = f.stored().at(-1); assert.equal(move.note, ''); assert.ok(move.id); assert.equal(move.undone, false);
  assert.ok(!JSON.stringify(f.receipts).includes('Rui')); assert.match(f.node('swapout').innerHTML, /Troca feita/);
});
test('failed settleTaps stops confirmation before any swap or promise mutation', async () => {
  const f = fixture(); f.seed({ 1: 2 }, [{ who: 'Rui', code: '1', n: 1 }]); f.swap(); f.run("TAP={'3':1}");
  f.fail((op, key) => op === 'set' && key === MK);
  assert.equal(await f.run('confirmSwap()'), false); assert.equal(f.stored().length, 1); assert.equal(f.promises()[0].n, 1);
  assert.deepEqual(f.plain('TAP'), { 3: 1 }); assert.equal(f.receipts.length, 0); assert.match(f.node('live').textContent, /por guardar/);
});
test('double confirmation in one tab creates one move and one receipt', async () => {
  const f = fixture(); f.seed({ 1: 2 }, [{ who: 'Rui', code: '1', n: 1 }]); f.swap();
  const results = await Promise.all([f.run('confirmSwap()'), f.run('confirmSwap()')]);
  assert.equal(results.filter(Boolean).length, 1); assert.equal(f.stored().length, 2); assert.equal(f.receipts.length, 1);
});
test('a stale handover in another tab must be reviewed after the promise was ended', async () => {
  const shared = sharedState(), a = fixture(shared), b = fixture(shared); a.seed({ 1: 4 }, [{ who: 'Rui', code: '1', n: 1 }]); b.refresh(); a.swap(); b.swap();
  assert.equal(await a.run('confirmSwap()'), true); assert.equal(await b.run('confirmSwap()'), false);
  assert.equal(a.stored().filter(m => m.type === 'swap').length, 1); assert.match(b.node('swapout').innerHTML, /mudaram/);
});
test('ordinary swap revalidates promises added in another tab before its storage event', async () => {
  const shared = sharedState(), a = fixture(shared), b = fixture(shared); a.seed({ 1: 2 }); b.refresh(); a.swap('', '1', '2'); await b.form('Ana', '1');
  assert.equal(await a.run('confirmSwap()'), false); assert.equal(a.stored().length, 1); assert.equal(a.promises()[0].who, 'Ana');
});
test('full quota before journal preparation changes no application key', async () => {
  const f = fixture(); f.seed(); const before = new Map(f.shared.data); f.fail((op, key) => op === 'set' && key === JK);
  assert.equal(await f.run("withCollectionWrite(()=>writeAll({'one':'a','two':'b'}))"), false);
  assert.deepEqual(f.shared.data, before); assert.equal(f.run('canSave'), true); assert.equal(f.writes.filter(w => w[1] !== JK).length, 0);
});
test('rollback touches only successfully changed keys, including null before-images', async () => {
  const f = fixture(); f.seed(); f.shared.data.set('same', 'unchanged'); f.shared.data.set('second', 'old');
  f.fail((op, key) => op === 'set' && key === 'second');
  assert.equal(await f.run("withCollectionWrite(()=>writeAll({'new-key':'new','same':'unchanged','second':'new'}))"), false);
  assert.equal(f.shared.data.has('new-key'), false); assert.equal(f.shared.data.get('second'), 'old');
  assert.equal(f.writes.some(w => w[1] === 'same'), false); assert.equal(f.writes.some(w => w[0] === 'remove' && w[1] === 'second'), false);
});
test('rollback failure keeps recovery bytes and blocks subsequent real tap handler until reload', async () => {
  const f = fixture(); f.seed({ 1: 2 }, [{ who: 'Rui', code: '1', n: 1 }]); f.swap(); const beforeMoves = f.shared.data.get(MK);
  f.fail((op, key, value) => op === 'set' && (key === PK || key === MK && value === beforeMoves));
  assert.equal(await f.run('confirmSwap()'), false); assert.ok(f.shared.data.has(JK)); assert.equal(f.run('canSave'), false);
  assert.equal(f.node('updated').textContent, 'recuperação pendente'); assert.equal(f.receipts.length, 0);
  f.run("tapCard({dataset:{code:'3'}},false,0,0)"); assert.deepEqual(f.plain('TAP'), {});
  f.fail(null); const reopened = fixture(f.shared); assert.equal(await reopened.run('recoverPendingCollectionWrite()'), true);
  assert.equal(f.shared.data.get(MK), beforeMoves); assert.equal(f.shared.data.has(JK), false); assert.equal(f.promises()[0].n, 1);
});
test('recovery refuses to overwrite a third value written after a failed rollback', async () => {
  const f = fixture(); f.seed(); f.shared.data.set('one', 'third-party');
  f.shared.data.set(JK, JSON.stringify({ version: 1, entries: [['one', 'before', 'after']] }));
  assert.equal(await f.run('recoverPendingCollectionWrite()'), false); assert.equal(f.shared.data.get('one'), 'third-party'); assert.ok(f.shared.data.has(JK));
});
test('recovery handles an interrupted prepared transaction without changing keys that were not written', async () => {
  const f = fixture(); f.seed(); f.shared.data.set('one', 'after'); f.shared.data.set('two', 'before2');
  f.shared.data.set(JK, JSON.stringify({ version: 1, entries: [['one', 'before1', 'after'], ['two', 'before2', 'after2']] }));
  assert.equal(await f.run('recoverPendingCollectionWrite()'), true); assert.equal(f.shared.data.get('one'), 'before1'); assert.equal(f.shared.data.get('two'), 'before2');
  assert.equal(f.writes.some(w => w[1] === 'two'), false);
});
test('malformed recovery journal is preserved and disables writes', async () => {
  const f = fixture(); f.seed(); f.shared.data.set(JK, '{broken');
  assert.equal(await f.run('recoverPendingCollectionWrite()'), false); assert.equal(f.shared.data.get(JK), '{broken'); assert.equal(f.run('canSave'), false);
});
test('mid-session recovery never invokes a callback with stale collection definitions or cached moves', async () => {
  const shared = sharedState(), a = fixture(shared), b = fixture(shared);
  a.seed({ 1: 2 }, [{ who: 'Rui', code: '1', n: 1 }]); a.swap(); const beforeMoves = shared.data.get(MK);
  a.fail((op, key, value) => op === 'set' && (key === PK || key === MK && value === beforeMoves));
  assert.equal(await a.run('confirmSwap()'), false);
  b.refresh(); assert.deepEqual(b.plain('OWNED'), { 1: 1, 2: 1 });
  assert.equal(await b.run("withCollectionWrite(()=>{globalThis.calledAfterRecovery=true;refreshPromiseState();return true;})"), false);
  assert.equal(b.run('typeof calledAfterRecovery'), 'undefined'); assert.equal(b.run('collectionWriteRecovered'), true);
  assert.equal(b.run('canSave'), false); assert.equal(shared.data.get(MK), beforeMoves);
  b.run("tapCard({dataset:{code:'3'}},false,0,0)"); assert.deepEqual(b.plain('TAP'), {});
  assert.equal(shared.data.get(MK), beforeMoves); assert.match(b.node('updated').textContent, /reabrir/);
});
test('startup recovery marks changed collection definitions for reload; no-journal startup leaves flag false', async () => {
  const f = fixture(); f.seed();
  assert.equal(await f.run('recoverPendingCollectionWrite()'), true); assert.equal(f.run('collectionWriteRecovered'), false);
  f.shared.data.set('colecoes-minhas', '["partial"]');
  f.shared.data.set(JK, JSON.stringify({ version: 1, entries: [['colecoes-minhas', '[]', '["partial"]']] }));
  assert.equal(await f.run('recoverPendingCollectionWrite()'), true); assert.equal(f.run('collectionWriteRecovered'), true);
  assert.equal(f.shared.data.get('colecoes-minhas'), '[]');
});
test('without Locks, advanced changes refuse clearly while ordinary tap flush stays synchronous', async () => {
  const f = fixture(undefined, { locks: false }); f.seed({ 1: 2 });
  assert.equal(await f.run('recoverPendingCollectionWrite()'), true); await f.form('Rui', '1');
  assert.deepEqual(f.promises(), []); assert.match(f.node('pmsg').textContent, /atualiza este navegador/); assert.equal(f.run('canSave'), true);
  f.run("TAP={'3':1};globalThis.flushing=flushTaps()");
  assert.deepEqual(f.plain('positive(tally(readStoredMoves()))'), { 1: 2, 3: 1 }); await f.run('flushing');
});
test('without Locks an existing recovery journal is preserved and blocks changes instead of promising ordinary editing', async () => {
  const f = fixture(undefined, { locks: false }); f.seed();
  const journal = JSON.stringify({ version: 1, entries: [['example', null, 'partial']] }); f.shared.data.set(JK, journal);
  assert.equal(await f.run('recoverPendingCollectionWrite()'), false); assert.equal(f.shared.data.get(JK), journal);
  assert.equal(f.run('canSave'), false); assert.match(f.node('live').textContent, /recuperação pendente/); assert.ok(!/Podes continuar/.test(f.node('live').textContent));
});
test('malformed promises leave the album readable without being overwritten; valid restored names remain escaped', async () => {
  const f = fixture(); f.seed({ 1: 2 }); f.shared.data.set(PK, '{broken'); f.refresh(); assert.deepEqual(f.plain('OWNED'), { 1: 2 });
  await f.form('Rui <b>X</b>', '1'); assert.equal(f.shared.data.get(PK), '{broken');
  assert.match(f.node('pmsg').textContent, /Não foi possível ler as cartas prometidas/); assert.equal(f.run('freeSpares("1")'), 0);
  // Only an explicit valid restoration permits the next reservation. Rendering
  // names as text remains covered separately from recovering unreadable data.
  f.shared.data.set(PK, '[]'); f.refresh(); await f.form('Rui <b>X</b>', '1'); f.run('renderPromises()');
  assert.ok(f.node('plist').innerHTML.includes('Rui &lt;b&gt;X&lt;/b&gt;')); assert.ok(!f.node('plist').innerHTML.includes('<b>X</b>'));
});
test('legacy text restore commits ledger and clamped promises together; quota failure can be retried', async () => {
  const f = fixture(); f.seed({ 1: 3 }, [{ who: 'Rui', code: '1', n: 2 }]); f.copy(); const before = new Map(f.shared.data);
  f.fail((op, key) => op === 'set' && key === PK);
  assert.equal(await f.run('restoreCopy()'), false); assert.deepEqual(f.shared.data, before); assert.ok(!/Cópia reposta:/.test(f.node('rstout').innerHTML));
  f.fail(null); assert.equal(await f.run('restoreCopy()'), true); assert.deepEqual(f.plain('OWNED'), { 1: 1 }); assert.equal(f.shared.data.get(PK), '[]');
  assert.equal(f.stored().filter(m => m.type === 'restore').length, 1); assert.equal(await f.run('restoreCopy()'), false);
});
test('legacy text restore without Locks preserves ledger and promises', async () => {
  const f = fixture(undefined, { locks: false }); f.seed({ 1: 3 }, [{ who: 'Rui', code: '1', n: 1 }]); f.copy(); const before = new Map(f.shared.data);
  assert.equal(await f.run('restoreCopy()'), false); assert.deepEqual(f.shared.data, before); assert.match(f.node('live').textContent, /atualiza este navegador/);
});
test('legacy text restore stops on failed settleTaps and asks to review fresh quantities', async () => {
  const f = fixture(); f.seed({ 1: 3 }); f.copy(); f.run("TAP={'3':1}"); f.fail((op, key) => op === 'set' && key === MK);
  assert.equal(await f.run('restoreCopy()'), false); assert.equal(f.stored().length, 1); assert.deepEqual(f.plain('TAP'), { 3: 1 });
  f.fail(null); assert.equal(await f.run('restoreCopy()'), false); assert.equal(f.stored().filter(m => m.type === 'restore').length, 0); assert.match(f.node('rstout').innerHTML, /mudou/);
  assert.equal(await f.run('restoreCopy()'), true); assert.deepEqual(f.plain('OWNED'), { 1: 1 });
});
test('legacy text restore detects a promise added after its review, then preserves its target clamp', async () => {
  const shared = sharedState(), a = fixture(shared), b = fixture(shared); a.seed({ 1: 3 }); b.refresh(); a.copy(); await b.form('Rui', '1');
  assert.equal(await a.run('restoreCopy()'), false); assert.equal(a.stored().length, 1); assert.match(a.node('rstout').innerHTML, /mudou/);
  assert.equal(await a.run('restoreCopy()'), true); assert.equal(a.shared.data.get(PK), '[]');
});
test('generic failure keeps the caller quota text; recovery and no-Locks explanations take precedence', async () => {
  const f = fixture(); f.seed(); f.fail((op, key) => op === 'set' && key === JK);
  await f.run("withCollectionWrite(()=>writeAll({'x':'y'}))");
  assert.equal(f.run("collectionWriteMessage('Não há espaço para repor.')"), 'Não há espaço para repor.');
  f.fail(null); assert.equal(await f.run("withCollectionWrite(()=>{throw new Error('invalid plan')})"), false); assert.equal(f.run('canSave'), true);
});
