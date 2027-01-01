"use strict";
// Exercise the real collection adapters and marked-list cleanup. Unsupported
// edited headings must be visible to the caller, never silently lose a list.
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.resolve(__dirname, "../.."), quote = JSON.stringify;
const source = (name) => fs.readFileSync(path.join(ROOT, "src/js", name), "utf8");
const EDITS = ["*Repetidos: 7*", "_Repetidos:_ 7", "Tenho repetidos: 7", "- Repetidos: 7"];

function imported() {
  const definition = JSON.parse(fs.readFileSync(path.join(ROOT, "app/catalogue-template.json"), "utf8"));
  definition.title = "Euro 24";
  for (const code of ["7", "5", "9", "ALFA", ...EDITS, "OTHER-LISTA"]) {
    definition.cards.push({ code, section: "base", name: "", club: "", image: { status: "none", url: null } });
  }
  return definition;
}

function fixture({ id, definition, title = "Euro 24" } = {}) {
  const data = new Map(), writes = [];
  const custom = { id: "ceditedfixture", title, total: 30, word: "cromo" };
  if (definition) data.set("colecoes-catalogos-v1", quote([definition]));
  else if (!id) data.set("colecoes-minhas", quote([custom]));
  data.set("colecao-aberta", definition?.id || id || custom.id);
  const context = vm.createContext({ URL, URLSearchParams, TextEncoder, TextDecoder, Uint8Array,
    location: { hash: "", origin: "https://album.example.test", pathname: "/" },
    localStorage: {
      getItem(key) { return data.get(key) ?? null; },
      setItem(key) { writes.push(key); throw new Error("Reading a list must not write storage."); },
      removeItem(key) { writes.push(key); throw new Error("Reading a list must not remove storage."); }
    },
    fetch() { throw new Error("Reading a list must not use the network."); },
    btoa: (text) => Buffer.from(text, "binary").toString("base64"),
    atob: (text) => Buffer.from(text, "base64").toString("binary")
  });
  const run = (text) => vm.runInContext(text, context);
  for (const name of ["00-base.js", "00-config.js", "01-numeros.js", "02-catalogos.js", "02-idolos.js",
    "02-mundial.js", "03-colecoes.js", "04-cartas-ou-cromos.js", "08-ler-listas.js"]) {
    let text = source(name);
    if (name === "02-idolos.js") text = text.replace("{/*CARTAS*/}", fs.readFileSync(path.join(ROOT, "src/dados/idolos.json"), "utf8"));
    run(text);
  }
  run("let state={lang:'pt'},fixtureCounts={}; const held=code=>fixtureCounts[code]||0; const freeSpares=code=>Math.max(0,held(code)-1);");
  const json = (expression) => JSON.parse(run("JSON.stringify(" + expression + ")"));
  return { run, json, writes, marker: run("LIST_MARK"), title: run("COL.title"),
    read(text, fallback = "spares") {
      return json("(()=>{const text=" + quote(text) + ",other=otherCollection(text);if(other)return{other};const r=readFriend(text," + quote(fallback) + ");return{spares:[...r.spares],needs:[...r.needs],unknown:r.unknown};})()");
    }
  };
}

test("the four reported edits warn instead of silently dropping numbered spares", () => {
  for (const options of [{}, { id: "idolos" }]) {
    const f = fixture(options);
    for (const heading of EDITS) for (const fallback of ["spares", "needs"]) {
      assert.deepEqual(f.read(f.title + "\n" + heading + "\nFaltam: 5, 9\n" + f.marker, fallback),
        { spares: [], needs: ["5", "9"], unknown: [heading] });
    }
    assert.deepEqual(f.writes, []);
  }
});

test("edited Mundial headings are reported without turning part of a team code into another sticker", () => {
  const f = fixture({ id: "mundial26" });
  for (const edit of EDITS) {
    const heading = edit.replace("7", "POR 7");
    assert.deepEqual(f.read("Olá Mundial 2026\n" + heading + "\nMissing: BRA 3\n" + f.marker),
      { spares: [], needs: ["BRA 3"], unknown: [heading] });
  }
  assert.deepEqual(f.writes, []);
});

test("imported unsupported headings retain exact quoted code text in their warning", () => {
  const definition = imported();
  // A heading is not an exact printed code in this catalogue fixture.
  definition.cards = definition.cards.filter((card) => !EDITS.includes(card.code));
  const f = fixture({ definition });
  for (const edit of EDITS) {
    const heading = edit.replace("7", '"POR 15"; "AU-1"');
    assert.deepEqual(f.read("Euro 24\n" + heading + '\nMissing: "00"\n' + f.marker),
      { spares: [], needs: ["00"], unknown: [heading] });
  }
  assert.deepEqual(f.writes, []);
});

test("an alphabetic imported code also makes an unsupported skipped heading visible", () => {
  const f = fixture({ definition: imported() }), heading = '_Repetidos:_ "ALFA"';
  assert.deepEqual(f.read("Euro 24\n" + heading + '\nMissing: "00"\n' + f.marker),
    { spares: [], needs: ["00"], unknown: [heading] });
});

test("multiple skipped list-like lines are each reported while the valid remainder keeps its mode", () => {
  const f = fixture(), edits = ["*Spares: 7*", "_Missing:_ 5", "- Duplicates: 9"];
  assert.deepEqual(f.read("Hello 2027!\n*Euro 24*\n" + edits.join("\n") + "\nSpares: 4\nMissing: 6\n" + f.marker),
    { spares: ["4"], needs: ["6"], unknown: edits });
});

test("native PT and EN swap lists still round-trip for every real collection adapter", () => {
  for (const options of [{}, { id: "idolos" }, { id: "mundial26" }, { definition: imported() }]) {
    const f = fixture(options), codes = f.json("ALL"), spare = codes[0], missing = codes[1];
    for (const language of ["pt", "en"]) {
      const message = f.run("fixtureCounts=Object.fromEntries(ALL.map(code=>[code,1]));fixtureCounts[" + quote(spare) + "]=2;fixtureCounts[" + quote(missing) + "]=0;state.lang=" + quote(language) + ";swapText()");
      assert.deepEqual(f.read(message), { spares: [spare], needs: [missing], unknown: [] });
      const marked = message.endsWith(f.marker) ? message : message + "\n" + f.marker;
      assert.deepEqual(f.read("Hello 2027!\n" + marked), { spares: [spare], needs: [missing], unknown: [] });
    }
    assert.deepEqual(f.writes, []);
  }
});

test("numeric and list-like titles plus harmless greetings stay out of code lists and warnings", () => {
  for (const title of ["7", "Euro 24", "Missing spares album 24", "Tenho repetidos: 7"]) {
    const f = fixture({ title });
    for (const preamble of [title, "*" + title + "*", "_" + title + "_"]) {
      assert.deepEqual(f.read("Olá 2027!\n" + preamble + "\nSpares: 4\nMissing: 5\n" + f.marker),
        { spares: ["4"], needs: ["5"], unknown: [] });
    }
  }
});

test("quoted exact codes resembling edited headings or a foreign marker remain literal list items", () => {
  const f = fixture({ definition: imported() }), codes = [...EDITS, "OTHER-LISTA"];
  assert.deepEqual(f.read('Euro 24\nRepetidas: ' + codes.map(quote).join("; ") + '\nMissing: "00"\n' + f.marker),
    { spares: codes, needs: ["00"], unknown: [] });
  for (const code of EDITS) assert.deepEqual(f.read(code), { spares: [code], needs: [], unknown: [] });
});

test("canonical marker and imported revision checks still reject foreign lists before parsing", () => {
  const f = fixture();
  assert.match(f.read("Euro 24\n*Repetidos: 7*\nMissing: 5\nOTHER-LISTA").other, /outra coleção/);
  const first = imported(), second = imported(); second.revision++;
  const a = fixture({ definition: first }), b = fixture({ definition: second });
  const message = 'Euro 24\n_Repetidos:_ "POR 15"\nMissing: "00"\n' + a.marker;
  assert.match(b.read(message).other, /outra coleção ou revisão/);
  assert.deepEqual(b.writes, []);
});

test("unmarked inputs, marker-only input and real numeric items retain existing behaviour", () => {
  const f = fixture({ title: "7" });
  assert.deepEqual(f.read("7"), { spares: ["7"], needs: [], unknown: [] });
  assert.deepEqual(f.read("7\n" + f.marker, "needs"), { spares: [], needs: ["7"], unknown: [] });
  assert.deepEqual(f.read("*Repetidos: 7*\nFaltam: 5"), { spares: ["7"], needs: ["5"], unknown: [] });
  assert.deepEqual(f.read("Olá 24\n*7*\nMissing:\n7\n5\n" + f.marker),
    { spares: [], needs: ["7", "5"], unknown: [] });
});
