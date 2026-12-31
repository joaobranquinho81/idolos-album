"use strict";
// Actual serializers, reservation readers, top-line rendering and minus handlers.
// DOM nodes are small test doubles; collection adapters and stored data are real.
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.resolve(__dirname, "../.."), SRC = path.join(ROOT, "src/js");
const source = (name) => fs.readFileSync(path.join(SRC, name), "utf8");
const quote = JSON.stringify;

function fixture(options = {}) {
  const data = new Map(), nodes = new Map(), writes = [];
  let blocked = false, promiseKey = "";
  const custom = options.definition ? null : options.custom || { id: "ctrustfixture", title: "Euro 24", total: 30, word: "carta" };
  if (custom) data.set("colecoes-minhas", quote([custom]));
  if (options.definition) data.set("colecoes-catalogos-v1", quote([options.definition]));
  data.set("colecao-aberta", options.definition?.id || custom.id);
  function node(id) {
    if (!nodes.has(id)) {
      const classes = new Set();
      nodes.set(id, { value: "", textContent: "", innerHTML: "", disabled: false, hidden: true, style: {}, handlers: {},
        classList: { contains: (name) => classes.has(name), add: (name) => classes.add(name), remove: (name) => classes.delete(name),
          toggle(name, force) { const on = force ?? !classes.has(name); if (on) classes.add(name); else classes.delete(name); return on; } },
        addEventListener(name, handler) { this.handlers[name] = handler; },
        querySelector() { return node(id + ":child"); }, querySelectorAll() { return []; },
        setAttribute() {}, scrollIntoView() {}, focus() {}, insertAdjacentHTML(_, text) { this.innerHTML += text; } });
    }
    return nodes.get(id);
  }
  const context = vm.createContext({ URL, URLSearchParams, TextEncoder, TextDecoder, Uint8Array,
    location: { hash: "", origin: "https://album.example.test", pathname: "/" },
    localStorage: {
      getItem(key) { if (blocked && key === promiseKey) throw new Error("temporary read failure"); return data.get(key) ?? null; },
      setItem(key, value) { data.set(key, String(value)); writes.push(["set", key]); },
      removeItem(key) { data.delete(key); writes.push(["remove", key]); }
    },
    document: { getElementById: node, addEventListener() {} }, addEventListener() {},
    navigator: { locks: { request: (_, fn) => Promise.resolve().then(fn) } },
    setTimeout: () => 1, clearTimeout() {},
    btoa: (text) => Buffer.from(text, "binary").toString("base64"),
    atob: (text) => Buffer.from(text, "base64").toString("binary"),
    fetch() { throw new Error("These local operations must not use the network."); }
  });
  const run = (text) => vm.runInContext(text, context);
  for (const name of ["00-base.js", "00-config.js", "01-numeros.js", "02-catalogos.js", "02-idolos.js",
    "02-mundial.js", "03-colecoes.js", "04-cartas-ou-cromos.js"]) {
    let code = source(name);
    if (name === "02-idolos.js") code = code.replace("{/*CARTAS*/}", fs.readFileSync(path.join(ROOT, "src/dados/idolos.json"), "utf8"));
    run(code);
  }
  run("let VIEW=false,SWAP=false,state={lang:'pt',para:'',friend:'',dget:'',dgive:''}; const schedulePush=()=>{},save=()=>{};");
  for (const name of ["05-transacoes.js", "06-album.js", "08-ler-listas.js", "09-prometidas.js", "14-desenhar.js", "19-tocar.js", "20-janela-da-carta.js", "25-concluir-modelo.js"]) run(source(name));
  // Keep the rendering under test real, while avoiding unrelated grid/image work.
  run("render=()=>{renderTop();renderPromises();}; updateTile=()=>{}; scheduleRender=()=>{};");
  promiseKey = run("PROMISES_KEY");
  const moveKey = run("MOVES_KEY");
  data.set(moveKey, quote([{ id: "initial", at: "2026-12-31T10:00:00Z", type: "typed", add: options.quantities || { "5": 4 }, remove: {}, undone: false }]));
  data.set(promiseKey, "[]");
  run("MOVES=readStoredMoves();applyMoves();loadPromises();canSave=true;");
  const originalMoves = data.get(moveKey);
  return { data, writes, run, node, promiseKey, moveKey, marker: run("LIST_MARK"),
    json: (text) => JSON.parse(run("JSON.stringify(" + text + ")")),
    blockRead(value) { blocked = value; },
    putPromises(raw) { data.set(promiseKey, typeof raw === "string" ? raw : quote(raw)); },
    noWrites() { assert.deepEqual(writes, []); assert.equal(data.get(moveKey), originalMoves); },
    read(text, fallback = "spares") { return this.json(`(() => {
      const message=${quote(text)}, wrongCollection=otherCollection(message);
      if(wrongCollection)return{wrongCollection};
      const r=readFriend(message,${quote(fallback)});
      return{wrongCollection,spares:[...r.spares],needs:[...r.needs],unknown:r.unknown};
    })()`); },
    missing(codes, language) { return run(`(() => {
      const missing=new Set(${quote(codes)});
      const plan=FinishPlanModel.build({sections:SET.sections,quantities:Object.fromEntries(ALL.map(c=>[c,missing.has(c)?0:1])),promised:{}});
      return FinishPlanModel.missingList(plan,{title:COL.title,marker:LIST_MARK,language:${quote(language)},formatCodes:codes=>SET.ranges(codes,'-')});
    })()`); }
  };
}

test("unknown reservations are explicitly unconfirmed in shared PT/EN text and the header", () => {
  for (const failure of ["malformed", "read exception"]) {
    const f = fixture();
    f.putPromises([{ who: "PRIVATE_RECIPIENT", code: "5", n: 1 }]); f.run("loadPromises()");
    if (failure === "malformed") f.putPromises("{broken"); else f.blockRead(true);
    f.run("loadPromises();renderTop()");
    const header = f.node("subline").innerHTML;
    assert.match(header, /por confirmar/);
    assert.doesNotMatch(header, /ainda sem repetidas|sparebtn|\d+\s+(?:repetidas?|prometidas?)/);
    assert.match(header, /^4 cartas/);
    for (const language of ["pt", "en"]) {
      const text = f.run(`state.lang=${quote(language)};swapText()`);
      const spareLine = text.split("\n")[1];
      assert.equal(spareLine, language === "pt" ? "Repetidas: por confirmar" : "Spares: to be confirmed");
      assert.doesNotMatch(text, /PRIVATE_RECIPIENT/);
      assert.doesNotMatch(spareLine, /\d|nenhuma|none/);
    }
    f.noWrites();
  }
});

test("known empty reservations keep ordinary counts and known empty spare wording", () => {
  const f = fixture(); f.run("renderTop()");
  assert.match(f.node("subline").innerHTML, /3 repetidas para trocar/);
  assert.match(f.run("swapText()"), /Repetidas: 5 ×3/);
  f.run("OWNED={'5':1};renderTop()");
  assert.match(f.node("subline").innerHTML, /ainda sem repetidas/);
  assert.match(f.run("swapText()"), /Repetidas: nenhuma/);
  f.noWrites();
});

test("unreadable reservations give an earlier valid full-backup route without changing data", () => {
  const f = fixture(), raw = quote([{ who: "Ana", code: "5", n: 1 }, { who: "bad", code: "999", n: 1 }]);
  f.putPromises(raw); f.run("loadPromises();renderPromises()");
  const error = f.run("PROMISE_READ_FAILED");
  assert.match(error, /cópia completa anterior válida/i);
  assert.match(error, /não apagues os dados atuais/i);
  assert.match(error, /estado dessa cópia/i);
  assert.equal(f.node("pmsg").textContent, error);
  assert.equal(f.data.get(f.promiseKey), raw); f.noWrites();
});

test("the removal check itself clears a recovered read failure without writing storage", () => {
  const f = fixture(), list = [{ who: "Ana", code: "5", n: 1 }];
  f.putPromises(list); f.run("loadPromises()");
  f.blockRead(true); assert.equal(f.run("loadPromises()"), false);
  f.blockRead(false);
  assert.equal(f.run("isPromised('5')"), false);
  assert.equal(f.run("promiseReadProblem"), "");
  assert.equal(f.run("freeSpares('5')"), 2);
  assert.deepEqual(f.json("PROMISES"), list); f.noWrites();
});

test("a removal check also sees newly saved reservations before a storage event", () => {
  const f = fixture(), list = [{ who: "Ana", code: "5", n: 3 }];
  f.putPromises(list);
  assert.equal(f.run("isPromised('5')"), true);
  assert.equal(f.run("promiseReadProblem"), "");
  assert.deepEqual(f.json("PROMISES"), list); f.noWrites();
});

test("both actual minus handlers recover after a temporary read failure ends", async () => {
  for (const handler of ["grid", "viewer"]) {
    const f = fixture(); f.blockRead(true); f.run("loadPromises()"); f.blockRead(false);
    if (handler === "grid") { f.run("tapCard({dataset:{code:'5'}},true,0,0)"); await f.run("flushTaps()"); }
    else { f.run("vcode='5'"); await f.run("changeOne(-1)"); }
    assert.equal(f.run("held('5')"), 3);
    assert.equal(f.run("promiseReadProblem"), "");
    assert.equal(f.data.get(f.promiseKey), "[]");
    assert.deepEqual(f.writes, [["set", f.moveKey]]);
  }
});

test("unknown reservations still block removal, while ordinary additions preserve their bytes", async () => {
  const f = fixture(), raw = "{broken"; f.putPromises(raw); f.run("loadPromises()");
  f.run("tapCard({dataset:{code:'5'}},true,0,0)");
  assert.deepEqual(f.json("TAP"), {}); f.noWrites();
  f.run("tapCard({dataset:{code:'5'}},false,0,0)"); await f.run("flushTaps()");
  assert.equal(f.run("held('5')"), 5); assert.equal(f.data.get(f.promiseKey), raw);
  assert.deepEqual(f.writes, [["set", f.moveKey]]);
});

test("marked ordinary lists discard numeric decorated titles and greetings before the header", () => {
  const f = fixture();
  for (const language of ["pt", "en"]) {
    const original = f.run(`state.lang=${quote(language)};swapText()`), body = original.split("\n").slice(1).join("\n");
    const expected = f.read(original);
    for (const preamble of ["*Euro 24*", "Olá Euro 24", "Hello 2027!\n_Euro 24_"]) {
      assert.deepEqual(f.read(preamble + "\n" + body), expected);
    }
  }
  f.noWrites();
});

test("marked PT/EN completion lists ignore altered preambles without inventing a spare or count code", () => {
  const f = fixture();
  for (const language of ["pt", "en"]) {
    const body = f.missing(["5", "9"], language).split("\n").slice(1).join("\n");
    for (const preamble of ["*Euro 24*", "Olá Euro 24", "Hello 2027!\n_Euro 24_"]) {
      assert.deepEqual(f.read(preamble + "\n" + body), { wrongCollection: "", spares: [], needs: ["5", "9"], unknown: [] });
    }
  }
  f.noWrites();
});

test("unmarked input, marker without a header and real item numbers after the header survive", () => {
  const f = fixture({ custom: { id: "ctrustfixture", title: "7", total: 30, word: "carta" } });
  for (const fallback of ["needs", "spares"]) {
    const expected = { wrongCollection: "", spares: [], needs: [], unknown: [] }; expected[fallback] = ["7"];
    assert.deepEqual(f.read("7", fallback), expected);
    assert.deepEqual(f.read("7\n" + f.marker, fallback), expected);
  }
  assert.deepEqual(f.read("Olá 24\n*7*\nMissing:\n7\n5\n" + f.marker), { wrongCollection: "", spares: [], needs: ["7", "5"], unknown: [] });
  assert.deepEqual(f.read("7\nMissing:\n5"), { wrongCollection: "", spares: ["7"], needs: ["5"], unknown: [] });
  assert.match(f.read("*7*\nMissing: 5\nOTHER-LISTA").wrongCollection, /outra coleção/);
  f.noWrites();
});

test("imported exact printed codes survive marked preamble cleanup and retain revision identity", () => {
  const definition = JSON.parse(fs.readFileSync(path.join(ROOT, "app/catalogue-template.json"), "utf8"));
  definition.title = "Euro 24";
  for (const code of ["Missing: 5", "7", "A;B", "A \"quote\" 2"]) definition.cards.push({ code, section: "base", name: "", club: "", image: { status: "none", url: null } });
  const f = fixture({ definition, quantities: {} }), wanted = ["Missing: 5", "7", "A;B", "A \"quote\" 2"];
  for (const language of ["pt", "en"]) {
    const body = f.missing(wanted, language).split("\n").slice(1).join("\n");
    assert.deepEqual(f.read("Olá Euro 24\n" + body), { wrongCollection: "", spares: [], needs: wanted, unknown: [] });
  }
  const next = JSON.parse(quote(definition)); next.revision++;
  assert.match(fixture({ definition: next }).read(f.missing(wanted, "en")).wrongCollection, /outra coleção ou revisão/);
  f.noWrites();
});
