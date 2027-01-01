"use strict";
// Exercise the actual header/list renderers when a reservation read fails during a QR draw.
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.resolve(__dirname, "../.."), quote = JSON.stringify;
const source = (name) => fs.readFileSync(path.join(ROOT, "src/js", name), "utf8");

function fixture({ id = "mundial26", language = "pt", gated = true } = {}) {
  const data = new Map([["colecao-aberta", id]]), nodes = new Map(), payloads = [], scripts = [], writes = [];
  let promiseKey = "", blocked = false, readCount = 0, failAt = Infinity;
  function node(id) {
    if (!nodes.has(id)) {
      const classes = new Set();
      nodes.set(id, { innerHTML: "", textContent: "", value: "", href: "", style: {}, handlers: {}, attributes: {},
        addEventListener(event, handler) { this.handlers[event] = handler; },
        setAttribute(name, value) { this.attributes[name] = value; },
        querySelector(selector) { return node(id + ":" + selector); },
        classList: { contains(name) { return classes.has(name); },
          toggle(name, force) { const on = force === undefined ? !classes.has(name) : force; if (on) classes.add(name); else classes.delete(name); return on; } }
      });
    }
    return nodes.get(id);
  }
  function qrcode() { let payload = ""; return { addData(value) { payload = value; },
    make() { payloads.push(payload); }, createSvgTag() { return "<svg>fixture</svg>"; } }; }
  qrcode.stringToBytesFuncs = { "UTF-8": (text) => Array.from(text, (c) => c.charCodeAt(0)) };
  const window = { qrcode: gated ? undefined : qrcode };
  const context = vm.createContext({ URL, URLSearchParams, TextEncoder, TextDecoder, Uint8Array, window,
    location: { hash: "", origin: "https://album.example.test", pathname: "/" },
    localStorage: {
      getItem(key) {
        if (key === promiseKey && (++readCount >= failAt || blocked)) throw new Error("reservation read failed");
        return data.get(key) ?? null;
      },
      setItem(key) { writes.push(key); throw new Error("Rendering must not write storage."); },
      removeItem(key) { writes.push(key); throw new Error("Rendering must not remove storage."); }
    },
    document: { getElementById: node, addEventListener() {}, createElement() { return { remove() {} }; },
      head: { appendChild(script) { scripts.push(script); } } },
    btoa: (text) => Buffer.from(text, "binary").toString("base64"),
    atob: (text) => Buffer.from(text, "base64").toString("binary")
  });
  const run = (text) => vm.runInContext(text, context);
  for (const name of ["00-base.js", "00-config.js", "01-numeros.js", "02-catalogos.js", "02-idolos.js", "02-mundial.js", "03-colecoes.js", "04-cartas-ou-cromos.js"]) {
    let text = source(name);
    if (name === "02-idolos.js") text = text.replace("{/*CARTAS*/}", fs.readFileSync(path.join(ROOT, "src/dados/idolos.json"), "utf8"));
    run(text);
  }
  run("let VIEW=false,state={lang:" + quote(language) + "},fixtureCounts={},fixtureRenderCalls=0; const held=code=>fixtureCounts[code]||0;");
  for (const name of ["08-ler-listas.js", "09-prometidas.js", "11-codigos-qr.js", "14-desenhar.js"]) run(source(name));
  // A full redraw would recurse into renderQr; this regression must update only the affected status surfaces.
  run("render=()=>{fixtureRenderCalls++;throw new Error('Unexpected full redraw from QR validation');};");
  promiseKey = run("PROMISES_KEY");
  data.set(promiseKey, quote([{ who: "Example person", code: run("ALL[0]"), n: 1 }]));
  run("fixtureCounts=Object.fromEntries(ALL.map(code=>[code,1]));fixtureCounts[ALL[0]]=4;fixtureCounts[ALL[1]]=0;loadPromises();");
  const refreshText = () => run("renderTop();$('swap').value=swapText();$('wa').href=waLink($('swap').value);renderPromises();");
  refreshText();
  return { run, node, data, payloads, scripts, promiseKey, writes, language,
    blockRead(value) { blocked = value; },
    failOnRead(number) { readCount = 0; failAt = number; },
    releaseLibrary() { window.qrcode = qrcode; for (const script of scripts) script.onload(); },
    tick: () => new Promise((resolve) => setImmediate(resolve)),
    refreshText,
    snapshot: () => [...data.entries()]
  };
}

function assertUnknown(f) {
  assert.match(f.node("subline").innerHTML, /repetid[ao]s para trocar por confirmar/);
  assert.doesNotMatch(f.node("subline").innerHTML, /sparebtn|ainda sem repetid[ao]s/);
  const spareLine = f.node("swap").value.split("\n")[1];
  assert.match(spareLine, f.language === "en" ? /^Spares: to be confirmed$/ : /^Repetid[ao]s: por confirmar$/);
  assert.equal(new URL(f.node("wa").href).searchParams.get("text"), f.node("swap").value);
  assert.match(f.node("pmsg").textContent, /Não foi possível ler as cartas prometidas/);
  assert.match(f.node("promised:summary").textContent, /por verificar/);
  for (const id of ["qr", "qr2"]) {
    assert.doesNotMatch(f.node(id).innerHTML, /<svg/);
    assert.match(f.node(id).innerHTML, /por confirmar/);
  }
  assert.equal(f.run("fixtureRenderCalls"), 0, "A status refresh must not recurse through render().");
  assert.equal(f.scripts.length, 1, "The failed draw must not restart the QR library request.");
  assert.deepEqual(f.writes, []);
}

test("late same-tab read failure replaces stale header, copy text and WhatsApp text before any redraw", async () => {
  for (const language of ["pt", "en"]) {
    const f = fixture({ language }), counts = f.run("JSON.stringify(fixtureCounts)"), before = f.snapshot();
    assert.match(f.node("subline").innerHTML, />2 repetid[ao]s para trocar</);
    assert.doesNotMatch(f.node("swap").value, /por confirmar|to be confirmed/);
    f.run("qrShown=true;mineShown=true;renderQr()");
    f.blockRead(true); f.releaseLibrary(); await f.tick();
    assertUnknown(f);
    assert.equal(f.payloads.length, 0);
    assert.equal(f.run("JSON.stringify(fixtureCounts)"), counts);
    assert.deepEqual(f.snapshot(), before);
    assert.doesNotMatch(f.node("swap").value, /Example person/);
  }
});

test("late malformed reservation bytes remain untouched while all sharing surfaces become unknown", async () => {
  const f = fixture(); f.run("qrShown=true;mineShown=true;renderQr()");
  f.data.set(f.promiseKey, "{broken reservation bytes"); const before = f.snapshot();
  f.releaseLibrary(); await f.tick();
  assertUnknown(f); assert.equal(f.payloads.length, 0); assert.deepEqual(f.snapshot(), before);
});

test("a failure in the second draw cancels the first visible QR as well as the pending draw", async () => {
  const f = fixture(); f.failOnRead(3);
  f.run("qrShown=true;mineShown=true;renderQr()"); f.releaseLibrary(); await f.tick();
  assert.equal(f.payloads.length, 1, "The first guard succeeds before the second read fails.");
  assertUnknown(f);
  await f.tick(); assert.equal(f.payloads.length, 1, "No replacement QR is generated after the failure.");
});

test("an immediate QR read failure also refreshes previously valid header and list text", async () => {
  const f = fixture(); f.run("qrShown=true;mineShown=true;renderQr()"); f.releaseLibrary(); await f.tick();
  assert.equal(f.payloads.length, 2); assert.match(f.node("qr").innerHTML, /<svg/);
  f.blockRead(true); f.run("renderQr()"); await f.tick();
  assertUnknown(f); assert.equal(f.payloads.length, 2);
});

test("valid plain-text and binary QR draws retain their payloads, status text and storage", async () => {
  for (const id of ["idolos", "mundial26"]) {
    const f = fixture({ id }), expected = f.run("packList()"), before = f.snapshot();
    const header = f.node("subline").innerHTML, list = f.node("swap").value, link = f.node("wa").href;
    f.run("qrShown=true;mineShown=true;renderQr()"); f.releaseLibrary(); await f.tick();
    assert.deepEqual(f.payloads, [expected, expected]);
    assert.match(f.node("qr").innerHTML, /<svg/); assert.match(f.node("qr2").innerHTML, /<svg/);
    assert.equal(f.node("subline").innerHTML, header); assert.equal(f.node("swap").value, list); assert.equal(f.node("wa").href, link);
    assert.equal(f.run("fixtureRenderCalls"), 0); assert.equal(f.run("promiseReadProblem"), "");
    assert.equal(f.scripts.length, 1); assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.writes, []);
  }
});
