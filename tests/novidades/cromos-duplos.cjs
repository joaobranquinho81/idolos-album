"use strict";
// One physical sticker that fills two places in the album ("678a" and "746a"): one item, one quantity, found by either printed half.
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const context = vm.createContext({ URL, TextEncoder });
vm.runInContext(fs.readFileSync(path.resolve(__dirname, "../../src/js/02-catalogos.js"), "utf8"), context);
const C = vm.runInContext("Catalogues", context), setOf = vm.runInContext("catalogueSet", context);
const json = (v) => JSON.parse(JSON.stringify(v));
const base = (cards, revision = 1) => ({ schemaVersion: 1, id: "cat_inventadoduplos", revision, title: "Coleção inventada", word: "cromo", publisher: "Editora inventada",
  season: "2099", edition: "Teste", market: "Teste", release: { precision: "unknown", value: null }, source: { label: "Dados inventados", url: null, recordedOn: null },
  sections: [{ id: "base", name: "Base", kind: "base" }], cards: cards.map((c) => ({ section: "base", name: "", club: "", ...c })) });
const pair = (a, b) => ({ code: a + "-" + b, aliases: [a, b] });
const good = () => base([{ code: "677" }, pair("678a", "746a"), pair("678b", "752a"), { code: "745" }]);

test("a double sticker is one item, and either half finds it", () => {
  const checked = C.validate(good()); assert.equal(checked.ok, true, checked.errors.join("\n"));
  const col = C.collection(good()), set = setOf(col);
  assert.equal(col.total, 4);
  for (const typed of ["678a-746a", "678a", "746a", "678A", " 746A "]) assert.equal(C.resolveCode(col, typed), "678a-746a", typed);
  assert.deepEqual(json(set.readCodes("746a 677 678b x3", true).codes), ["678a-746a", "677", "678b-752a", "678b-752a", "678b-752a"]);
  assert.equal(set.exactCode("752a"), "678b-752a"); assert.equal(C.resolveCode(col, "678"), null);
});
test("lists and copies are written with the full code, whichever half was typed", () => {
  const col = C.collection(good()), read = C.readCodes(col, "746a; 678b", true);
  assert.equal(C.writeCodes(col, read.codes), '"678a-746a"; "678b-752a"');
  const friend = setOf(col).readFriend("Repetidas: 752a\nFaltam: 678a", "spares");
  assert.deepEqual([[...friend.spares], [...friend.needs], json(friend.unknown)], [["678b-752a"], ["678a-746a"], []]);
  assert.deepEqual(json(C.readCopyBody(col, '"678a-746a" ×2; "677"').target), { "678a-746a": 2, "677": 1 });
});
test("a half that could mean two stickers is refused, in any letter case", () => {
  for (const cards of [[pair("1a", "2a"), { code: "3a-4a", aliases: ["1a", "4a"] }], [pair("1a", "2a"), { code: "1a" }], [pair("1a", "2a"), { code: "2A" }],
    [{ code: "1a-2a", aliases: ["1a", "1a"] }], [{ code: "1a-2a", aliases: ["1a-2a"] }]])
    assert.match(C.validate(base(cards)).errors.join("\n"), /outro nome/, JSON.stringify(cards));
  for (const aliases of ["1a", [], [1], [" 1a"], ["constructor"], ["a", "b", "c", "d", "e"]]) assert.equal(C.validate(base([{ code: "x", aliases }])).ok, false, JSON.stringify(aliases));
});
test("an update keeps what each half means and never moves it to another sticker", () => {
  const old = C.validate(good()).value;
  const next = (cards) => C.plan(base(cards, 2), [old], []);
  const more = next([{ code: "677" }, pair("678a", "746a"), pair("678b", "752a"), { code: "745" }, pair("679a", "718b")]);
  assert.equal(more.ok, true, more.errors.join("\n")); assert.equal(more.action, "update");
  assert.equal(next([{ code: "677" }, { code: "678a-746a", aliases: ["678a"] }, pair("678b", "752a"), { code: "745" }]).ok, false);
  assert.equal(next([{ code: "677" }, { code: "678a-746a", aliases: ["678a", "752a"] }, { code: "678b-752a", aliases: ["678b", "746a"] }, { code: "745" }]).ok, false);
});
test("catalogues without halves are stored exactly as before", () => {
  const plain = base([{ code: "1" }, { code: "2" }]), stored = C.validate(plain).value;
  assert.equal(stored.cards.some((c) => "aliases" in c), false);
  assert.equal(C.plan(plain, [stored], []).action, "duplicate");
  const doubles = C.validate(good()).value; assert.deepEqual(json(C.registry(JSON.stringify([doubles]))[0]), json(doubles));
});
