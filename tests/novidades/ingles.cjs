"use strict";
// Every text the page can show has its English in src/dados/ingles.json, and no English is left over.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), test = require("node:test");
const ROOT = path.resolve(__dirname, "../.."), read = (name) => fs.readFileSync(path.join(ROOT, "src", name), "utf8");
const ENGLISH = JSON.parse(read("dados/ingles.json"));
const words = (text) => text.replace(/\s+/g, " ").trim();
// The same split as L() in 00-base.js: words between tags, and the texts of labels.
function pieces(text) {
  return (text.match(/^[^<>]*>|<[^>]*(?:>|$)|[^<]+/g) || []).flatMap((piece) => /^<|>$|="/.test(piece)
    ? [...piece.matchAll(/(?:aria-label|placeholder|title|alt)="([^"]*)/g)].map((m) => m[1]) : [piece]).map(words).filter((x) => /\p{L}{2,}/u.test(x));
}
const TEXT = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, decode = (literal) => vm.runInNewContext(literal);
// Said in Portuguese on purpose: marks inside lists and copies, names kept in the album, and texts that already come in both languages beside them.
const KEPT = /cópia: "$|^08-ler-listas\.js:\d+ "(?:Dás: |Autógrafos repetidos [^"]*|\\nFaltam: )"|"Coleção partilhada"$|"Mudar para português"$|"carta"$|^17-\S+ " para "$|^15-importar-catalogo\.js/;
const files = fs.readdirSync(path.join(ROOT, "src/js")).filter((f) => f.endsWith(".js"));
function used() {
  const found = new Map(), add = (text, where) => { for (const p of pieces(text)) if (!found.has(p)) found.set(p, where); };
  for (const f of files) {
    const code = read("js/" + f);
    for (const m of code.matchAll(/(?<![\w.$])(?:L|W|say|showState|fullError)\((?=((?:[^()"']|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')*))/g)) for (const t of m[1].match(TEXT) || []) add(decode(t), f);
    for (const m of code.matchAll(/^const (?:WRITE_\w+|DAMAGED|PROMISE_READ_FAILED|NO_ROOM|FULL_PENDING) = ("(?:[^"\\]|\\.)*")/gm)) add(decode(m[1]), f);
    for (const m of code.matchAll(/(?<![\w.$])inPortuguese\(([^;]*?)\) \}/g)) for (const t of m[1].match(TEXT) || []) add(decode(t), f);
  }
  if (Object.values(JSON.parse(read("dados/idolos.json"))).some((card) => card.name === "Emblema")) add("Emblema", "cartas");
  const page = read("pagina.html").replace(/<!--[\s\S]*?-->/g, "").replace(/<option[^>]*>[^<]*<\/option>/g, "").replace(/<button[^>]*id="langbtn"[^>]*>[^<]*<\/button>/, "");
  for (const p of page.match(/<[^>]*>|[^<]+/g)) add(p.replace(/&#10;/g, "\n"), "pagina.html");
  const context = vm.createContext({ location: { hash: "" }, localStorage: { getItem: () => null }, navigator: { languages: ["pt"] }, document: { getElementById: () => null } });
  vm.runInContext(["00-base.js", "00-config.js", "01-numeros.js", "02-catalogos.js", "02-idolos.js", "02-mundial.js", "03-colecoes.js"].map((f) => read("js/" + f)).join("\n") +
    "\n;globalThis.data = [...BUILT_IN.flatMap((c) => [c.title, c.ask, c.lists]), ownCollection({ id: 'caaaaa', title: 'x', total: 3 }).ask, ownCollection({ id: 'caaaaa', title: 'x', total: 3 }).lists, ...[...BUILT_IN, { id: 'c1', word: 'cromo', total: 3 }, { id: 'c1', word: 'carta', total: 3 }].flatMap((c) => setOf(c).sections.flatMap((s) => [s.name, s.note || ''])), 'opcional'];", context);
  for (const t of context.data) for (const line of [t]) add(line, "nomes das coleções");
  return found;
}
if (process.argv.includes("--faltam")) { for (const [t, f] of used()) if (!(t in ENGLISH)) console.log(JSON.stringify(t) + ",   " + f); process.exit(); }
test("every text of the page has its English", () => { assert.deepEqual([...used()].filter(([t]) => !(t in ENGLISH)), []); });
test("no English is left over or empty", () => { const now = used(); assert.deepEqual(Object.keys(ENGLISH).filter((k) => !now.has(k) || !ENGLISH[k].trim()), []); });
test("no sentence of the source escapes the translation", () => {
  // Portuguese words with accents, or common short words, in a text that is not marked with L, W, say or showState.
  const loose = [];
  for (const f of files.filter((f) => !/^(00-base|02-|03-|04-|2[3-8]-)/.test(f))) read("js/" + f).split("\n").forEach((line, i) => {
    if (/^const (?:WRITE_\w+|DAMAGED|PROMISE_READ_FAILED|NO_ROOM|FULL_PENDING) = /.test(line)) return;      // shown through say() or L()
    const code = line.replace(/(?<!:)\/\/.*$/, "").replace(/note: "[^"]*"/g, "").replace(/(?<![\w.$])(?:L|W|say|showState|fullError|inPortuguese|tx|catalogueReviewText|Error)\((?:[^()"']|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\((?:[^()"']|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')*\))*\)/g, "");
    for (const t of code.match(TEXT) || []) if (/[ãõçáéíóúâêô]|\b(?:não|para|com|desta|que|uma|carta|falta|tens|outra)\b/i.test(decode(t))) loose.push(f + ":" + (i + 1) + " " + t);
  });
  assert.deepEqual(loose.filter((x) => !KEPT.test(x)), []);
});
