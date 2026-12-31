"use strict";
// Exercise the actual promise, transaction, ledger and drawing source modules.
// These checks do not change or substitute any existing browser acceptance case.
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.resolve(__dirname, "../..");
const source = (name) => fs.readFileSync(path.join(ROOT, "src/js", name), "utf8");
const MK = "idolos-album-moves", PK = "idolos-album-prometidas", JK = "colecoes-gravacao-pendente-v1";

function promiseFixture({ button = true } = {}) {
  const data = new Map(), nodes = new Map(), writes = [];
  let failPromiseWrite = false, release, lockCalls = 0, queue = Promise.resolve();
  const gate = new Promise((resolve) => { release = resolve; });
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, { value: "", textContent: "", innerHTML: "", disabled: false, handlers: {},
      addEventListener(name, handler) { this.handlers[name] = handler; },
      querySelector() { return id === "pform" ? button ? node("submit") : null : node(id + ":child"); },
      querySelectorAll() { return []; }, scrollIntoView() {} });
    return nodes.get(id);
  }
  const storage = {
    getItem: (key) => data.has(key) ? data.get(key) : null,
    setItem(key, value) { if (key === PK && failPromiseWrite) throw new Error("QuotaExceededError");
      value = String(value); data.set(key, value); writes.push([key, value]); },
    removeItem(key) { data.delete(key); }
  };
  const context = vm.createContext({ console, localStorage: storage,
    navigator: { locks: { request(name, fn) {
      assert.equal(name, "colecoes-write-v1"); lockCalls++;
      const next = queue.then(() => gate).then(fn); queue = next.catch(() => {}); return next;
    } } },
    document: { getElementById: node, addEventListener() {} }, addEventListener() {},
    setTimeout: () => 1, clearTimeout() {} });
  const run = (code) => vm.runInContext(code, context);
  run(source("00-base.js"));
  run(`const COL={id:'idolos',title:'Ídolos',store:'idolos-album'}, ALL=['1','2','3'];
    const ORDER=new Map(ALL.map((code,index)=>[code,index])), W=text=>text, byOrder=(a,b)=>Number(a)-Number(b);
    const movesKey=col=>col.store+'-moves', promisesKey=col=>col.store+'-prometidas';
    const schedulePush=()=>{}, render=()=>{}, scheduleRender=()=>{}, updateTile=()=>{};
    const readCodes=text=>({codes:text.trim()?text.trim().split(/\\s+/):[],unknown:[]});
    let VIEW=false;`);
  for (const name of ["05-transacoes.js", "06-album.js", "09-prometidas.js"]) run(source(name));
  data.set(MK, JSON.stringify([{ id: "initial", at: "2026-12-31T10:00:00Z", type: "typed", add: { "1": 4, "2": 3 }, remove: {}, undone: false }]));
  data.set(PK, "[]");
  run("MOVES=readStoredMoves();applyMoves();loadPromises();canSave=true;");
  const originalLedger = data.get(MK);
  return { node, data, writes, run, release,
    tick: () => new Promise((resolve) => setImmediate(resolve)),
    fail(value) { failPromiseWrite = value; },
    fill(who, codes) { node("pwho").value = who; node("pcodes").value = codes; },
    submit() { return node("pform").handlers.submit({ preventDefault() {} }); },
    promises: () => JSON.parse(data.get(PK)),
    committedWrites: () => writes.filter(([key]) => key === PK).length,
    lockCalls: () => lockCalls,
    ledgerUnchanged: () => assert.equal(data.get(MK), originalLedger)
  };
}

test("overlapping promise submissions waiting for the lock commit one intention", async () => {
  const f = promiseFixture(); f.fill("Rui", "1");
  const first = f.submit(), duplicate = f.submit();
  await f.tick();
  const disabledWhilePending = f.node("submit").disabled;
  f.release(); await Promise.all([first, duplicate]);
  assert.deepEqual(f.promises(), [{ who: "Rui", code: "1", n: 1 }]);
  assert.equal(f.committedWrites(), 1); assert.equal(f.lockCalls(), 1);
  assert.equal(disabledWhilePending, true); assert.equal(f.node("submit").disabled, false);
  assert.equal(f.node("pcodes").value, ""); assert.equal(f.node("pwho").value, "Rui");
  f.ledgerUnchanged();
});

test("edits made while the submitted promise waits are not erased or submitted", async () => {
  const f = promiseFixture(); f.fill("Rui", "1"); const pending = f.submit();
  await f.tick(); f.fill("Ana", "2"); const duplicate = f.submit();
  f.release(); await Promise.all([pending, duplicate]);
  assert.deepEqual(f.promises(), [{ who: "Rui", code: "1", n: 1 }]);
  assert.equal(f.node("pcodes").value, "2"); assert.equal(f.node("pwho").value, "Ana");
  await f.submit();
  assert.deepEqual(f.promises(), [{ who: "Rui", code: "1", n: 1 }, { who: "Ana", code: "2", n: 1 }]);
  assert.equal(f.node("pcodes").value, ""); f.ledgerUnchanged();
});

test("failed storage rolls back and releases the form for exactly one safe retry", async () => {
  const f = promiseFixture(); f.fill("Rui", "1"); f.fail(true);
  const first = f.submit(), duplicate = f.submit(); f.release(); await Promise.all([first, duplicate]);
  assert.deepEqual(f.promises(), []); assert.equal(f.data.has(JK), false);
  assert.equal(f.node("pcodes").value, "1"); assert.equal(f.node("submit").disabled, false);
  assert.match(f.node("pmsg").textContent, /Não foi possível guardar/);
  f.fail(false); await f.submit();
  assert.deepEqual(f.promises(), [{ who: "Rui", code: "1", n: 1 }]);
  assert.equal(f.committedWrites(), 1); assert.equal(f.node("pcodes").value, "");
  assert.equal(f.node("pmsg").textContent, ""); f.ledgerUnchanged();
});

test("two deliberate submissions after completion still reserve two copies", async () => {
  const f = promiseFixture(); f.release(); f.fill("Rui", "1"); await f.submit();
  f.fill("Rui", "1"); await f.submit();
  assert.deepEqual(f.promises(), [{ who: "Rui", code: "1", n: 2 }]);
  assert.equal(f.committedWrites(), 2); f.ledgerUnchanged();
});

test("invalid input does not leave the promise form busy", async () => {
  const f = promiseFixture(); f.release(); f.fill("", "1"); await f.submit();
  assert.equal(f.lockCalls(), 0); assert.match(f.node("pmsg").textContent, /nome da pessoa/);
  f.fill("Rui", "1"); await f.submit();
  assert.deepEqual(f.promises(), [{ who: "Rui", code: "1", n: 1 }]);
});

test("the form guard works without a submit button and preserves an existing disabled state", async () => {
  for (const button of [false, true]) {
    const f = promiseFixture({ button }); f.node("submit").disabled = true; f.fill("Rui", "1");
    const first = f.submit(), duplicate = f.submit(); f.release(); await Promise.all([first, duplicate]);
    assert.deepEqual(f.promises(), [{ who: "Rui", code: "1", n: 1 }]);
    assert.equal(f.node("submit").disabled, true); assert.equal(f.committedWrites(), 1);
  }
});

function headingFixture(total, done) {
  const text = { textContent: "" }, small = { textContent: "" }, ring = { attributes: {}, setAttribute(key, value) { this.attributes[key] = value; } };
  const head = { dataset: { id: "test" }, querySelector: (name) => name === "text" ? text : small,
    querySelectorAll: () => [{}, ring] };
  const context = vm.createContext({ console, head, sectionCodes: Array.from({ length: total }, (_, i) => String(i + 1)), done,
    document: { addEventListener() {} }, stubNode: { addEventListener() {} } });
  vm.runInContext("const SET={sections:[{id:'test',name:'Test',codes:sectionCodes}]}, held=code=>Number(code)<=done?1:0, $=()=>stubNode;", context);
  vm.runInContext(source("14-desenhar.js"), context); vm.runInContext("updateHead(head)", context);
  return { text, small, ring };
}

test("actual section heading never rounds 251 of 252 up to 100 percent", () => {
  const almost = headingFixture(252, 251), complete = headingFixture(252, 252);
  assert.equal(almost.text.textContent, "99%"); assert.equal(almost.small.textContent, "251 / 252");
  assert.equal(complete.text.textContent, "100%");
  assert.equal(almost.ring.attributes["stroke-dasharray"], "136.8 200");
});

test("empty and wholly missing sections display zero rather than NaN", () => {
  assert.equal(headingFixture(0, 0).text.textContent, "0%");
  assert.equal(headingFixture(252, 0).text.textContent, "0%");
});
