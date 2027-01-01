"use strict";
// When the main collection of any album may be used, and what still waits beside it. Invented codes only.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), test = require("node:test");
const root = path.join(__dirname, "../.."), read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
const load = () => import("../../ferramentas/listas.mjs");
const run = (from, to, prefix = "", name = (c) => "Nome " + c) => Array.from({ length: to - from + 1 }, (_, i) => prefix + (from + i)).map((c) => [c, name(c), prefix ? "Extras " + prefix : "Equipa"]);
const list = (source, cards, more = {}) => ({ source, cards, ...more });
const main = [{ to: 20 }];

test("the publisher's own list is enough for the main collection", async () => {
  const { assess } = await load(), r = assess({ main, lists: [list("editora", run(1, 20), { official: true })] });
  assert.deepEqual([r.status, r.evidence, r.main.length, r.waiting], ["ready", "publisher", 20, []]);
});
test("two lists of different sites with the same codes are enough, however each one writes them", async () => {
  const { assess } = await load();
  const r = assess({ main: [{ to: 20 }, { prefix: "X", to: 3 }], lists: [list("a", [...run(1, 20), ...run(1, 3, "X0")]), list("b", [...run(1, 20), ...run(1, 3, "X ")])] });
  assert.deepEqual([r.status, r.evidence, r.main.length, r.main.at(-1).code], ["ready", "two_lists", 23, "X03"]);
  assert.equal(assess({ main, lists: [list("a", run(1, 20)), list("a", run(1, 20))] }).status, "pending");          // the same site twice is one list
});
test("one list is enough only when it has as many codes as the publisher says", async () => {
  const { assess } = await load(), one = [list("a", run(1, 20))];
  assert.deepEqual([assess({ main, total: 20, lists: one }).evidence, assess({ main, total: 20, lists: one }).status], ["list_and_total", "ready"]);
  for (const total of [undefined, 19, 21]) assert.equal(assess({ main, total, lists: one }).status, "pending");
});
test("a missing number is never filled in, and keeps the collection waiting", async () => {
  const { assess } = await load(), holes = run(1, 20).filter(([c]) => c !== "7");
  const r = assess({ main, total: 20, lists: [list("a", holes), list("b", holes)] });
  assert.equal(r.status, "pending"); assert.deepEqual(r.missing, ["7"]); assert.ok(!r.main.some((c) => c.code === "7"));
  const whole = assess({ main, lists: [list("a", holes), list("b", run(1, 20)), list("c", run(1, 20))] });                 // two others have it
  assert.deepEqual([whole.status, whole.evidence, whole.main.length], ["ready", "two_lists", 20]);
});
test("a version with a letter (7B) is another card, unless the collection numbers its cards that way", async () => {
  const { assess } = await load(), versions = [...run(1, 20), ["7B", "Nome 7", "Versões"]];
  const r = assess({ main, total: 20, lists: [list("a", versions)] }); assert.deepEqual([r.status, r.main.length, r.waiting[0].codes], ["ready", 20, ["7B"]]);
  const pairs = run(1, 20).flatMap(([c, n, s]) => [[c + "a", n, s], [c + "b", n + " outro", s]]);
  assert.equal(assess({ main: [{ to: 20, letters: true }], total: 40, lists: [list("a", pairs)] }).main.length, 40);
});
test("double stickers carry two numbers, and a name written wrongly in one list does not undo two that agree", async () => {
  const { assess } = await load(), pairs = [...run(1, 18), ["19a-20a", "Ana / Rui", "Duplos"], ["19b-20b", "Eva / Ivo", "Duplos"]], double = [{ to: 20, letters: true }];
  const r = assess({ main: double, lists: [list("a", pairs), list("b", pairs)] }); assert.deepEqual([r.status, r.main.length, r.main.at(-1).code, r.missing], ["ready", 20, "19b-20b", []]);
  const u = (name) => [...run(1, 20), ["U1", name, "Extras"]];
  assert.deepEqual(assess({ main, lists: [list("a", u("Ana Bala")), list("b", u("Ana Bela")), list("c", u("Ana Bela"))] }).extras.map((c) => [c.code, c.name]), [["U1", "Ana Bela"]]);
});
test("a code listed twice in one list does not count twice", async () => {
  const { assess } = await load(); assert.equal(assess({ main, total: 20, lists: [list("a", [...run(1, 19), ["19", "Outro", "Equipa"]])] }).status, "pending");
});
test("extras never hold the main collection: each one enters when two lists agree, the rest waits by name and number", async () => {
  const { assess } = await load();
  const r = assess({ main, lists: [list("a", [...run(1, 20), ...run(1, 4, "U0", () => "Nome igual"), ["LE-AB", "Ana Bela", "Edição limitada"], ["LE-CD", "Carla Dias", "Edição limitada"]]),
    list("b", [...run(1, 20), ...run(1, 4, "U", () => "Nome igual"), ["LE-AB", "ANA BELA", "LE"], ["LE-EF", "Eva Faria", "LE"]])] });
  assert.equal(r.status, "ready"); assert.deepEqual(r.extras.map((c) => c.code), ["U01", "U02", "U03", "U04", "LE-AB"]);
  assert.deepEqual(r.waiting, [{ group: "LE", total: 2, codes: ["LE-CD", "LE-EF"] }]);
});
test("the publisher may also state how many cards an extra part has: one list with that number is enough for it", async () => {
  const { assess } = await load(), cards = [...run(1, 20), ...run(1, 5, "C")];
  assert.equal(assess({ main, total: 20, parts: { C: 5 }, lists: [list("a", cards)] }).extras.length, 5);
  assert.deepEqual([assess({ main, total: 20, parts: { C: 6 }, lists: [list("a", cards)] })].map((r) => [r.extras.length, r.waiting[0].total]), [[0, 5]]);
});
test("the same extra code with another name in the other list waits", async () => {
  const { assess } = await load();
  const r = assess({ main, lists: [list("a", [...run(1, 20), ["LE-AB", "Ana Bela", "LE"]]), list("b", [...run(1, 20), ["LE-AB", "Abel Brito", "LE"]])] });
  assert.deepEqual([r.extras.length, r.waiting[0].codes], [0, ["LE-AB"]]);
});
test("every ready collection of the library says what confirms it, and its list has no gap between its numbers", () => {
  const entries = [...read("src/dados/biblioteca.json").entries, ...read("src/dados/diretorio.json").entries].filter((e) => e.catalogue);
  assert.equal(entries.length, 37);
  for (const e of entries) {
    assert.ok(["publisher", "two_lists", "list_and_total"].includes(e.checklist.evidence), e.id); assert.ok(Array.isArray(e.checklist.waiting), e.id);
    const d = read("src/dados/" + e.catalogue.file), base = new Set(d.sections.filter((s) => s.kind === "base").map((s) => s.id));
    // a double sticker ("678a-746a") takes the place of two numbers
    const n = new Set(d.cards.filter((c) => base.has(c.section) && /^\d+[a-z]?(-\d+[a-z]?)?$/.test(c.code)).flatMap((c) => c.code.match(/\d+/g).map(Number)));
    if (n.size) assert.equal(n.size, Math.max(...n) - Math.min(...n) + 1, e.id);
    assert.ok(d.cards.every((c) => !("name" in c) && !("club" in c)), e.id);                                          // names stay out of the public edition
  }
});
