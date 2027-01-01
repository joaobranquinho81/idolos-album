"use strict";
// The ledger of what was already seen: no repeated rows, collections or notices.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), test = require("node:test");
const root = path.join(__dirname, "../.."), clone = (x) => JSON.parse(JSON.stringify(x));
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
const entries = [...read("src/dados/biblioteca.json").entries, ...read("src/dados/diretorio.json").entries];
const saved = read("ferramentas/registo.json"), day = "2027-01-08";
const seen = (id, more = {}) => ({ source_system: "loja_teste", source_record_id: id, title: "Coleção inventada " + id, ...more });
const load = () => import("../../ferramentas/registo.mjs");

test("the same observations twice add no row and no notice", async () => {
  const { intake, notices } = await load(), list = [seen("1"), seen("2")];
  const first = intake(saved, list, day); assert.deepEqual(first.added, ["loja_teste:1", "loja_teste:2"]);
  const second = intake(first.ledger, [...list, ...clone(list)], "2027-01-15");
  assert.deepEqual([second.added, second.changed, second.conflicts], [[], [], []]); assert.deepEqual(second.ledger.rows, first.ledger.rows);
  assert.deepEqual(notices(saved, entries, day).fresh, []);                                    // everything in the library today is already noted
});
test("a new observation waits for a person: it is never approved, named or joined to a collection by itself", async () => {
  const { intake } = await load(), r = intake(saved, [seen("1", { title: "FIFA 365 2027" })], day);
  assert.equal(r.ledger.rows["loja_teste:1"].decision, "pending"); assert.equal(r.ledger.rows["loja_teste:1"].id, undefined);
  assert.ok(!JSON.stringify(r.ledger.rows["loja_teste:1"]).includes("FIFA"));
});
test("changed text keeps the identity and asks for a new look; a page that disappears or a source that fails removes nothing", async () => {
  const { intake } = await load(), first = intake(saved, [seen("1")], day).ledger;
  first.rows["loja_teste:1"] = { ...first.rows["loja_teste:1"], decision: "approved", id: "lib_inventada" };
  const r = intake(first, [seen("1", { title: "Outro nome" })], day);
  assert.deepEqual(r.changed, ["loja_teste:1"]); assert.equal(r.ledger.rows["loja_teste:1"].id, "lib_inventada"); assert.equal(r.ledger.rows["loja_teste:1"].decision, "approved");
  assert.deepEqual(intake(first, [], day).ledger.rows, first.rows);
  assert.throws(() => intake(first, null, day)); assert.throws(() => intake(first, [{ title: "sem chave" }], day));
});
test("two different answers for the same record in one reading are a conflict, and neither is kept", async () => {
  const { intake } = await load(), r = intake(saved, [seen("1"), seen("1", { title: "Contrário" })], day);
  assert.deepEqual(r.conflicts, ["loja_teste:1"]); assert.equal(r.ledger.rows["loja_teste:1"], undefined);
});
test("one notice for each real step of a collection; price, text, dates or country order give none", async () => {
  const { notices } = await load(), now = clone(entries), e = now.find((x) => x.id === "lib_paniniefl202627");
  e.note += " Texto novo."; e.updatedOn = day; now.reverse(); assert.deepEqual(notices(saved, now, day).fresh, []);
  e.checklist.status = "ready"; e.catalogue = { file: "catalogos/cat_paniniefl2627gb.json", id: "cat_paniniefl2627gb", revision: 1 };
  const first = notices(saved, now, day); assert.deepEqual(first.fresh, ["lib_paniniefl202627|ready"]);
  assert.deepEqual(notices(first.ledger, now, "2027-02-01").fresh, []);
  e.catalogue.revision = 2; assert.deepEqual(notices(first.ledger, now, day).fresh, []);         // a correction is not a release
});
test("the saved ledger is complete: every row decided, every approved row points at a collection of the library, each collection has a source", () => {
  const rows = Object.entries(saved.rows), ids = new Set(entries.map((e) => e.id)), count = {};
  for (const [key, row] of rows) { count[row.decision] = (count[row.decision] || 0) + 1; assert.match(key, /^[a-z][a-z0-9_]+:\S/); assert.match(row.seen, /^[0-9a-f]{12}$/); assert.equal(!!row.id, row.decision === "approved", key); if (row.id) assert.ok(ids.has(row.id), key + " " + row.id); assert.ok(saved.reasons[row.why], key); }
  assert.deepEqual(count, { out_of_scope: 1253, approved: 158, held: 64 }); assert.equal(rows.length, 1475);
  const sourced = new Set(rows.map(([, r]) => r.id)); assert.deepEqual([...ids].filter((id) => !sourced.has(id)), []);
  assert.ok(!/https?:|"title"/.test(JSON.stringify(saved.rows)));
});
