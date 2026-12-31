"use strict";
// Strict reservation reads and write guards using the actual source modules.
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.resolve(__dirname, "../.."), PK = "idolos-album-prometidas", MK = "idolos-album-moves";
const source = (name) => fs.readFileSync(path.join(ROOT, "src/js", name), "utf8");
function fixture({ holdLock = false } = {}) {
  const data = new Map(), nodes = new Map(), writes = [];
  let readFails = false, release, queue = Promise.resolve();
  const gate = holdLock ? new Promise((resolve) => { release = resolve; }) : Promise.resolve();
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, { value: "", textContent: "", innerHTML: "", disabled: false, hidden: false, handlers: {},
      addEventListener(name, handler) { this.handlers[name] = handler; },
      querySelector() { return node(id + ":child"); }, querySelectorAll() { return []; },
      scrollIntoView() {}, focus() {}, insertAdjacentHTML(_, value) { this.innerHTML = value + this.innerHTML; } });
    return nodes.get(id);
  }
  const localStorage = {
    getItem(key) { if (readFails && key === PK) throw new Error("Reservation storage read unavailable"); return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); writes.push(["set", key, String(value)]); },
    removeItem(key) { data.delete(key); writes.push(["remove", key]); }
  };
  const context = vm.createContext({ console, localStorage, navigator: { locks: { request(_, fn) {
    const next = queue.then(() => gate).then(fn); queue = next.catch(() => {}); return next;
  } } }, document: { getElementById: node, addEventListener() {} }, addEventListener() {}, setTimeout: () => 1, clearTimeout() {} });
  const run = (text) => vm.runInContext(text, context);
  run(source("00-base.js"));
  run(`const COL={id:'idolos',title:'Ídolos',store:'idolos-album',mark:'IDOLOS'}, ALL=['1','2','3'];
    const ORDER=new Map(ALL.map((code,index)=>[code,index])), W=text=>text, byOrder=(a,b)=>Number(a)-Number(b), isAuto=()=>false;
    const movesKey=col=>col.store+'-moves', promisesKey=col=>col.store+'-prometidas';
    const schedulePush=()=>{}, render=()=>{}, save=()=>{}, scheduleRender=()=>{}, updateTile=()=>{};
    const readCodes=text=>({codes:text.trim()?text.trim().split(/\\s+/):[],unknown:[]}), writeCodes=values=>values.join(' ');
    const receiptText=()=>'', drawQr=()=>{}, otherCollection=()=>false, textOutsideCodes=text=>text, spell=counts=>JSON.stringify(counts);
    const SET={readCopyBody:text=>{const target={};for(const code of text.trim().split(/\\s+/))if(code)target[code]=(target[code]||0)+1;return{target,bad:[]};}};
    let VIEW=false,state={dget:'',dgive:'',para:'',friend:'',fm:'spares',lang:'pt'};`);
  for (const name of ["05-transacoes.js", "06-album.js", "09-prometidas.js", "10-trocar.js", "16-copia.js", "19-tocar.js", "20-janela-da-carta.js"]) run(source(name));
  data.set(MK, JSON.stringify([{ id: "initial", at: "2026-12-31T10:00:00Z", type: "typed", add: { "1": 3, "2": 2 }, remove: {}, undone: false }]));
  data.set(PK, "[]"); run("MOVES=readStoredMoves();applyMoves();loadPromises();canSave=true;");
  const initialMoves = data.get(MK);
  return { data, node, run, writes,
    json(expression) { return JSON.parse(run("JSON.stringify(" + expression + ")")); },
    blockRead(value) { readFails = value; }, release: () => release?.(),
    tick: () => new Promise((resolve) => setImmediate(resolve)),
    form(who = "Ana", codes = "1") { node("pwho").value = who; node("pcodes").value = codes; return node("pform").handlers.submit({ preventDefault() {} }); },
    ledgerUnchanged() { assert.equal(data.get(MK), initialMoves); },
    noWrites() { assert.deepEqual(writes, []); }
  };
}

test("missing reservation key and explicit empty array are valid empty snapshots", () => {
  const f = fixture();
  for (const raw of [null, "[]"]) {
    if (raw === null) f.data.delete(PK); else f.data.set(PK, raw);
    assert.deepEqual(f.json("readPromiseSnapshot()"), { ok: true, promises: [] });
    assert.equal(f.run("loadPromises()"), true); assert.equal(f.run("promiseReadProblem"), "");
    assert.equal(f.run("freeSpares('1')"), 2);
    assert.equal(f.data.get(PK), raw === null ? undefined : raw);
  }
  f.noWrites(); f.ledgerUnchanged();
});

test("fresh snapshot reads preserve exact valid reservations without changing cached state", () => {
  const f = fixture(), list = [{ who: "Rui <b>X</b>", code: "1", n: 2 }], raw = JSON.stringify(list);
  f.data.set(PK, raw);
  assert.deepEqual(f.json("readPromiseSnapshot()"), { ok: true, promises: list });
  assert.deepEqual(f.json("PROMISES"), []); assert.equal(f.run("promiseReadProblem"), "");
  assert.equal(f.run("loadPromises()"), true); assert.deepEqual(f.json("PROMISES"), list);
  assert.equal(f.run("freeSpares('1')"), 0); assert.equal(f.data.get(PK), raw);
  f.noWrites(); f.ledgerUnchanged();
});

test("malformed JSON, null and every non-array outer value are unavailable rather than empty", () => {
  for (const raw of ["{broken", "", "null", "{}", "1", "false", '"text"']) {
    const f = fixture(); f.data.set(PK, raw);
    const snapshot = f.json("readPromiseSnapshot()");
    assert.equal(snapshot.ok, false); assert.deepEqual(snapshot.promises, []);
    assert.match(snapshot.error, /Não foi possível ler as cartas prometidas/);
    assert.equal(f.run("loadPromises()"), false); assert.ok(f.run("promiseReadProblem"));
    assert.equal(f.run("freeSpares('1')"), 0); assert.equal(f.run("canSave"), true);
    assert.deepEqual(f.json("OWNED"), { "1": 3, "2": 2 }); assert.equal(f.data.get(PK), raw);
    f.noWrites(); f.ledgerUnchanged();
  }
});

test("any malformed reservation invalidates the whole snapshot instead of silently filtering it", () => {
  const good = { who: "Rui", code: "1", n: 1 };
  const invalid = [null, {}, { ...good, who: "" }, { ...good, who: " ".repeat(3) }, { ...good, who: "A".repeat(31) },
    { ...good, code: "999" }, { ...good, n: "1" }, { ...good, n: 0 }, { ...good, n: -1 }, { ...good, n: 1.5 }, { ...good, n: 1000 }];
  for (const bad of invalid) {
    const f = fixture(), raw = JSON.stringify([good, bad]); f.data.set(PK, raw);
    assert.equal(f.run("readPromiseSnapshot().ok"), false); assert.equal(f.run("loadPromises()"), false);
    assert.deepEqual(f.json("PROMISES"), []); assert.equal(f.run("freeSpares('1')"), 0);
    assert.equal(f.data.get(PK), raw); f.noWrites();
  }
});

test("a read exception retains the last valid snapshot but hides available duplicates", () => {
  const f = fixture(), list = [{ who: "Rui", code: "1", n: 1 }], raw = JSON.stringify(list);
  f.data.set(PK, raw); f.run("loadPromises()"); f.blockRead(true);
  assert.equal(f.run("readPromiseSnapshot().ok"), false);
  assert.equal(f.run("promiseReadProblem"), "", "the pure read does not mutate the status");
  assert.equal(f.run("loadPromises()"), false); assert.deepEqual(f.json("PROMISES"), list);
  assert.equal(f.run("freeSpares('1')"), 0); assert.equal(f.run("freeSpares('2')"), 0);
  assert.equal(f.data.get(PK), raw); assert.equal(f.run("canSave"), true);
  f.noWrites(); f.ledgerUnchanged();
});

test("reservation attempts refuse unreadable data with a clear warning and preserve its bytes", async () => {
  for (const raw of ["{broken", "null", '[{"who":"Rui","code":"1","n":"1"}]']) {
    const f = fixture(); f.data.set(PK, raw); f.run("loadPromises()");
    await f.form();
    assert.equal(f.data.get(PK), raw); assert.match(f.node("pmsg").textContent, /Não foi possível ler as cartas prometidas/);
    assert.match(f.node("live").textContent, /disponibilidade para troca está por confirmar/);
    assert.equal(f.node("pcodes").value, "1"); assert.equal(f.node("pform:child").disabled, false);
    f.noWrites(); f.ledgerUnchanged();
  }
});

test("a reservation read failure inside the writer lock cannot invoke a change or write", async () => {
  const f = fixture({ holdLock: true });
  const pending = f.run("updatePromises(list=>{globalThis.changed=true;return [...list,{who:'Ana',code:'1',n:1}]})");
  await f.tick(); f.data.set(PK, "{became unreadable"); f.release();
  assert.equal(await pending, false); assert.equal(f.run("typeof changed"), "undefined");
  assert.equal(f.data.get(PK), "{became unreadable"); f.noWrites(); f.ledgerUnchanged();
});

test("reservation writes also refuse a read exception without replacing the valid stored bytes", async () => {
  const f = fixture(), raw = JSON.stringify([{ who: "Rui", code: "1", n: 1 }]);
  f.data.set(PK, raw); f.run("loadPromises()"); f.blockRead(true); await f.form("Ana", "2");
  assert.equal(f.data.get(PK), raw); assert.match(f.node("pmsg").textContent, /Não foi possível ler as cartas prometidas/);
  f.noWrites(); f.ledgerUnchanged();
});

test("unknown reservations block both minus handlers while ordinary additions still save", async () => {
  const f = fixture(), raw = "{unreadable reservations"; f.data.set(PK, raw); f.run("loadPromises()");
  f.run("tapCard({dataset:{code:'1'}},true,0,0)");
  assert.deepEqual(f.json("TAP"), {}); assert.match(f.node("live").textContent, /Não foi possível ler as cartas prometidas/);
  f.run("vcode='1'"); await f.run("changeOne(-1)");
  assert.match(f.node("vstat").textContent, /Não foi possível ler as cartas prometidas/);
  f.noWrites(); f.ledgerUnchanged();
  f.run("tapCard({dataset:{code:'1'}},false,0,0);flushTaps()");
  assert.equal(f.run("held('1')"), 4); assert.equal(f.data.get(PK), raw);
  assert.equal(f.run("freeSpares('1')"), 0);
});

test("successful reread after explicit restoration clears status and allows a fresh reservation", async () => {
  const f = fixture(); f.data.set(PK, "{broken"); f.run("loadPromises();renderPromises()");
  assert.match(f.node("pmsg").textContent, /Não foi possível ler/); assert.equal(f.node("plist").innerHTML, "");
  f.data.set(PK, "[]"); assert.equal(f.run("loadPromises()"), true); f.run("renderPromises()");
  assert.equal(f.run("promiseReadProblem"), ""); assert.equal(f.node("pmsg").textContent, "");
  assert.equal(f.run("freeSpares('1')"), 2); await f.form("Ana", "1");
  assert.deepEqual(JSON.parse(f.data.get(PK)), [{ who: "Ana", code: "1", n: 1 }]);
  assert.equal(f.run("freeSpares('1')"), 1); f.ledgerUnchanged();
});

test("read access recovering without data replacement restores the original reservations", () => {
  const f = fixture(), list = [{ who: "Rui", code: "1", n: 2 }], raw = JSON.stringify(list);
  f.data.set(PK, raw); f.run("loadPromises()"); f.blockRead(true); f.run("loadPromises()");
  f.blockRead(false); assert.equal(f.run("loadPromises()"), true);
  assert.deepEqual(f.json("PROMISES"), list); assert.equal(f.run("promiseReadProblem"), "");
  assert.equal(f.run("freeSpares('1')"), 0); assert.equal(f.data.get(PK), raw); f.noWrites();
});

test("existing swap confirmation stops before writes if reservations became unreadable", async () => {
  const f = fixture(); f.run("state.para='Rui';state.dgive='1';state.dget='2';startSwap()");
  f.data.set(PK, "{broken after review");
  assert.equal(await f.run("confirmSwap()"), false);
  assert.match(f.node("swapout").innerHTML, /Não foi possível ler as cartas prometidas/);
  assert.doesNotMatch(f.node("swapout").innerHTML, /pode faltar espaço/);
  assert.equal(f.data.get(PK), "{broken after review"); f.noWrites(); f.ledgerUnchanged();
});

test("swap handover refuses a fresh unreadable reservation state before showing any checklist", () => {
  for (const failure of ["malformed", "null", "read exception"]) {
    const f = fixture(), raw = failure === "malformed" ? "{broken before handover" : failure === "null" ? "null" : "[]";
    f.run("state.dgive='1';state.dget='3';startSwap()");
    assert.ok(f.run("pendingSwap"), "a prior valid checklist existed");
    f.data.set(PK, raw); if (failure === "read exception") f.blockRead(true);
    f.run("startSwap()");
    assert.equal(f.run("pendingSwap"), null, "the previous agreement cannot remain confirmable");
    assert.match(f.node("swapout").innerHTML, /Não foi possível ler as cartas prometidas/);
    assert.doesNotMatch(f.node("swapout").innerHTML, /Entreguem|class="tile"|id="swapyes"/);
    assert.equal(f.data.get(PK), raw); f.noWrites(); f.ledgerUnchanged();
  }
});

test("swap handover rereads new promises before allowing an ordinary exchange", () => {
  const f = fixture(), raw = JSON.stringify([{ who: "Rui", code: "1", n: 2 }]);
  f.run("state.dgive='1';state.dget='3'"); f.data.set(PK, raw); f.run("startSwap()");
  assert.equal(f.run("pendingSwap"), null);
  assert.match(f.node("swapout").innerHTML, /está prometida a Rui/);
  assert.doesNotMatch(f.node("swapout").innerHTML, /Entreguem|class="tile"|id="swapyes"/);
  assert.equal(f.data.get(PK), raw); f.noWrites(); f.ledgerUnchanged();
});

test("a recovered reservation read can open a fresh handover without changing inventory", () => {
  const f = fixture(); f.run("state.dgive='1';state.dget='3'"); f.blockRead(true); f.run("startSwap()");
  assert.equal(f.run("pendingSwap"), null); f.blockRead(false); f.run("startSwap()");
  assert.ok(f.run("pendingSwap")); assert.equal(f.run("promiseReadProblem"), "");
  assert.match(f.node("swapout").innerHTML, /Entreguem/);
  assert.match(f.node("swapout").innerHTML, /id="swapyes"/);
  assert.doesNotMatch(f.node("swapout").innerHTML, /Não foi possível ler/);
  f.noWrites(); f.ledgerUnchanged();
});

test("existing text restore stops before writes if reservations became unreadable", async () => {
  const f = fixture(); f.node("rsttext").value = "Ídolos cópia: 1"; f.run("showRestore()");
  f.data.set(PK, "{broken after review");
  assert.equal(await f.run("restoreCopy()"), false);
  assert.match(f.node("rstout").innerHTML, /Não foi possível ler as cartas prometidas/);
  assert.doesNotMatch(f.node("rstout").innerHTML, /pode faltar espaço/);
  assert.equal(f.data.get(PK), "{broken after review"); f.noWrites(); f.ledgerUnchanged();
});

test("undo rereads reservations, preserves unreadable data, and works after valid restoration", async () => {
  for (const failure of ["malformed", "read exception"]) {
    const f = fixture(), raw = failure === "malformed" ? "{initial unreadable reservations" : "[]";
    f.data.set(PK, raw);
    if (failure === "read exception") f.blockRead(true);
    assert.equal(f.run("promiseReadProblem"), "", "no earlier read has set an error flag");
    await f.run("undoMove('initial')");
    assert.match(f.node("live").textContent, /Não foi possível ler as cartas prometidas/);
    assert.equal(f.data.get(PK), raw); assert.equal(f.run("MOVES[0].undone"), false);
    f.noWrites(); f.ledgerUnchanged();
    f.blockRead(false); f.data.set(PK, "[]");
    await f.run("undoMove('initial')");
    assert.equal(f.run("MOVES[0].undone"), true); assert.deepEqual(f.json("OWNED"), {});
    assert.equal(f.data.get(PK), "[]"); assert.equal(f.run("promiseReadProblem"), "");
    assert.equal(f.node("live").textContent, "Desfeito.");
  }
});

test("shared viewing keeps private reservations out of the loaded view", () => {
  const f = fixture(); f.data.set(PK, JSON.stringify([{ who: "Rui", code: "1", n: 1 }])); f.run("loadPromises()");
  f.blockRead(true); f.run("VIEW=true"); assert.equal(f.run("loadPromises()"), true);
  assert.deepEqual(f.json("PROMISES"), []); assert.equal(f.run("promiseReadProblem"), ""); f.noWrites();
});
