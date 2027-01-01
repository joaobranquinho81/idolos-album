"use strict";
// Narrow follow-up checks for marked list headings and unknown-availability QR.
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.resolve(__dirname, "../.."), quote = JSON.stringify;
const source = (name) => fs.readFileSync(path.join(ROOT, "src/js", name), "utf8");
function fixture({ id, definition, gated = false } = {}) {
  const data = new Map(), nodes = new Map(), payloads = [], scripts = [], writes = [];
  let promiseKey = "", blocked = false;
  const custom = { id: "csharefixture", title: "Euro 24", total: 30, word: "cromo" };
  if (definition) data.set("colecoes-catalogos-v1", quote([definition]));
  else if (!id) data.set("colecoes-minhas", quote([custom]));
  data.set("colecao-aberta", definition?.id || id || custom.id);
  function node(name) {
    if (!nodes.has(name)) nodes.set(name, { innerHTML: "", textContent: "", value: "", handlers: {},
      addEventListener(event, handler) { this.handlers[event] = handler; },
      classList: { toggle() {} }, setAttribute() {}, querySelector() { return node(name + ":child"); } });
    return nodes.get(name);
  }
  function qrcode() { let text = ""; return { addData(value) { text = value; payloads.push(value); },
    make() {}, createSvgTag() { return "<svg>fixture</svg>"; } }; }
  qrcode.stringToBytesFuncs = { "UTF-8": (text) => Array.from(text, (c) => c.charCodeAt(0)) };
  const window = { qrcode: gated ? undefined : qrcode };
  const context = vm.createContext({ URL, URLSearchParams, TextEncoder, TextDecoder, Uint8Array, window,
    location: { hash: "", origin: "https://album.example.test", pathname: "/" },
    localStorage: {
      getItem(key) { if (blocked && key === promiseKey) throw new Error("temporary reservation read failure"); return data.get(key) ?? null; },
      setItem(key) { writes.push(key); throw new Error("Sharing must not write storage."); },
      removeItem(key) { writes.push(key); throw new Error("Sharing must not remove storage."); }
    },
    document: { getElementById: node, addEventListener() {}, createElement() { return { remove() {} }; }, head: { appendChild(script) { scripts.push(script); } } },
    btoa: (text) => Buffer.from(text, "binary").toString("base64"),
    atob: (text) => Buffer.from(text, "base64").toString("binary")
  });
  const run = (text) => vm.runInContext(text, context);
  for (const name of ["00-base.js", "00-config.js", "01-numeros.js", "02-catalogos.js", "02-idolos.js", "02-mundial.js", "03-colecoes.js", "04-cartas-ou-cromos.js"]) {
    let text = source(name);
    if (name === "02-idolos.js") text = text.replace("{/*CARTAS*/}", fs.readFileSync(path.join(ROOT, "src/dados/idolos.json"), "utf8"));
    run(text);
  }
  run("let VIEW=false,state={lang:'pt'},fixtureCounts={}; const held=code=>fixtureCounts[code]||0;");
  for (const name of ["08-ler-listas.js", "09-prometidas.js", "11-codigos-qr.js"]) run(source(name));
  promiseKey = run("PROMISES_KEY"); data.set(promiseKey, "[]"); run("loadPromises()");
  return { run, node, data, payloads, scripts, promiseKey, marker: run("LIST_MARK"), writes,
    blockRead(value) { blocked = value; },
    releaseLibrary() { window.qrcode = qrcode; for (const script of scripts) script.onload(); },
    tick: () => new Promise((resolve) => setImmediate(resolve)),
    json(expression) { return JSON.parse(run("JSON.stringify(" + expression + ")")); },
    read(text, fallback = "spares") { return this.json("(()=>{const text=" + quote(text) + ",other=otherCollection(text);if(other)return{other};const r=readFriend(text," + quote(fallback) + ");return{spares:[...r.spares],needs:[...r.needs],unknown:r.unknown};})()"); }
  };
}
function imported() {
  const definition = JSON.parse(fs.readFileSync(path.join(ROOT, "app/catalogue-template.json"), "utf8"));
  definition.title = "Euro 24";
  for (const code of ["7", "por confirmar", "to be confirmed", "Repetidas: por confirmar", "*Repetidos:* 7"]) {
    definition.cards.push({ code, section: "base", name: "", club: "", image: { status: "none", url: null } });
  }
  return definition;
}

test("exact-marked decorated and personal-prefix headings keep real spares before the missing header", () => {
  const f = fixture();
  for (const heading of ["*Repetidos:* 7", "**Repetidas:** 7", "**Spares:** 7", "Os meus repetidos: 7", "As minhas repetidas: 7"]) {
    assert.deepEqual(f.read("*Euro 24*\n" + heading + "\nFaltam: 5, 9\n" + f.marker),
      { spares: ["7"], needs: ["5", "9"], unknown: [] });
  }
  assert.deepEqual(f.writes, []);
});

test("heading cleanup preserves unmarked numbers, marker-only input, and item numbers after a heading", () => {
  const f = fixture();
  assert.deepEqual(f.read("7"), { spares: ["7"], needs: [], unknown: [] });
  assert.deepEqual(f.read("7\n" + f.marker), { spares: ["7"], needs: [], unknown: [] });
  assert.deepEqual(f.read("7\nMissing: 5"), { spares: ["7"], needs: ["5"], unknown: [] });
  assert.deepEqual(f.read("Olá 24\n*Repetidos:*\n7\nMissing:\n5\n" + f.marker), { spares: ["7"], needs: ["5"], unknown: [] });
  assert.match(f.read("Euro 24\n*Repetidos:* 7\nOTHER-LISTA").other, /outra coleção/);
});

test("imported status words are not rejected as unknown codes in a marked generated status line", () => {
  const f = fixture({ definition: imported() });
  for (const [spare, need] of [["Repetidas: por confirmar", "Faltam:"], ["Spares: to be confirmed", "Missing:"]]) {
    assert.deepEqual(f.read("Euro 24\n" + spare + "\n" + need + ' "POR 15"\n' + f.marker),
      { spares: [], needs: ["POR 15"], unknown: [] });
  }
});

test("quoted printed codes resembling status or decorated headers remain literal and revision-specific", () => {
  const definition = imported(), f = fixture({ definition });
  const codes = ["por confirmar", "to be confirmed", "Repetidas: por confirmar", "*Repetidos:* 7"];
  const text = 'Euro 24\n*Repetidas:* ' + codes.map(quote).join("; ") + '\nMissing: "POR 15"\n' + f.marker;
  assert.deepEqual(f.read(text), { spares: codes, needs: ["POR 15"], unknown: [] });
  assert.deepEqual(f.read("por confirmar"), { spares: ["por confirmar"], needs: [], unknown: [] });
  const next = JSON.parse(quote(definition)); next.revision++;
  assert.match(fixture({ definition: next }).read(text).other, /outra coleção ou revisão/);
  assert.deepEqual(f.writes, []);
});

test("unknown reservations disable both binary Mundial and plain-text QR payloads without writes", () => {
  for (const options of [{ id: "mundial26" }, { id: "idolos" }, { definition: imported() }]) {
    const f = fixture(options); f.run("fixtureCounts[ALL[0]]=4");
    f.data.set(f.promiseKey, "{broken");
    assert.equal(f.run("packList()"), null, "packList must reread rather than trust a stale success flag");
    assert.equal(f.data.get(f.promiseKey), "{broken"); assert.deepEqual(f.writes, []);
    f.data.set(f.promiseKey, "[]");
    assert.equal(typeof f.run("packList()"), "string"); assert.equal(f.run("promiseReadProblem"), "");
  }
});

test("valid QR formats are unchanged and Mundial retains its exact printed-code round trip", () => {
  const f = fixture({ id: "mundial26" });
  f.run("fixtureCounts=Object.fromEntries(ALL.map(code=>[code,1]));fixtureCounts['POR 7']=0;fixtureCounts['POR 15']=2");
  const packed = f.run("packList()");
  assert.match(packed, /^MUNDIAL26-LISTA [\w+/=]+ [\w+/=]+$/);
  assert.deepEqual(f.read(f.run("unpackList(" + quote(packed) + ")")), { spares: ["POR 15"], needs: ["POR 7"], unknown: [] });
  for (const options of [{ id: "idolos" }, { definition: imported() }]) {
    const plain = fixture(options); assert.equal(plain.run("packList()"), plain.run("swapText()"));
  }
});

test("a read failure clears an existing QR and stops new generation for both list displays", async () => {
  const f = fixture({ id: "mundial26" }); f.run("qrShown=true;mineShown=true;renderQr()"); await f.tick();
  assert.equal(f.payloads.length, 2); assert.match(f.node("qr").innerHTML, /<svg/);
  f.blockRead(true); f.run("renderQr()"); await f.tick();
  for (const box of ["qr", "qr2"]) {
    assert.doesNotMatch(f.node(box).innerHTML, /<svg/); assert.match(f.node(box).innerHTML, /por confirmar/);
  }
  assert.equal(f.payloads.length, 2); assert.deepEqual(f.writes, []);
});

test("a pending QR draw cannot overwrite the unknown warning after a rerender", async () => {
  const f = fixture({ id: "mundial26", gated: true });
  f.run("qrShown=true;mineShown=true;renderQr()"); assert.equal(f.scripts.length, 1);
  f.blockRead(true); f.run("renderQr()"); f.releaseLibrary(); await f.tick();
  assert.equal(f.payloads.length, 0);
  for (const box of ["qr", "qr2"]) { assert.doesNotMatch(f.node(box).innerHTML, /<svg/); assert.match(f.node(box).innerHTML, /por confirmar/); }
  f.blockRead(false); f.run("renderQr()"); await f.tick();
  assert.equal(f.payloads.length, 2); assert.match(f.node("qr").innerHTML, /<svg/);
  assert.deepEqual(f.writes, []);
});

test("the pending draw rechecks availability even before another render occurs", async () => {
  const f = fixture({ id: "mundial26", gated: true }); f.run("qrShown=true;renderQr()");
  f.blockRead(true); f.releaseLibrary(); await f.tick();
  assert.equal(f.payloads.length, 0); assert.doesNotMatch(f.node("qr").innerHTML, /<svg/);
  assert.match(f.node("qr").innerHTML, /por confirmar/);
});

test("hidden or changed list draws are invalidated without touching receipt/link QR formats", async () => {
  const hidden = fixture({ gated: true }); hidden.run("qrShown=true;renderQr();qrShown=false;renderQr()");
  hidden.releaseLibrary(); await hidden.tick(); assert.equal(hidden.payloads.length, 0);
  const changed = fixture({ gated: true }); changed.run("qrShown=true;renderQr();fixtureCounts['7']=2");
  changed.releaseLibrary(); await changed.tick(); assert.equal(changed.payloads.length, 0);
  assert.match(changed.node("qr").innerHTML, /lista mudou/i);
  const receipt = fixture({ gated: true }); receipt.run("drawQr('receipt fixture', $('qr3'), 'receipt')");
  receipt.blockRead(true); receipt.releaseLibrary(); await receipt.tick();
  assert.deepEqual(receipt.payloads, ["receipt fixture"]);
});
