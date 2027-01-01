"use strict";
// The reviewed news file: what the app accepts from the network, and what the repository publishes.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const root = path.join(__dirname, "../.."), box = { URL, TextEncoder, Intl, Date };
vm.createContext(box);
vm.runInContext(["23-comunidade-modelo.js", "23-informacao-modelo.js"].map((f) => fs.readFileSync(path.join(root, "src/js", f), "utf8")).join("\n") + "\nthis.feed = InformationFeed; this.model = CommunityModel;", box);
const { feed, model } = box, clone = (x) => JSON.parse(JSON.stringify(x));
const published = JSON.parse(fs.readFileSync(path.join(root, "app/feeds/uk-pt.json"), "utf8"));
let n = 0; const test = (name, fn) => { fn(); n++; console.log("PASS " + name); };
const read = (x, revision = 0, today = "2027-01-02") => feed.read(x, { revision, today });

test("the published file is accepted whole: 25 organiser-dated events, releases with separate states", () => {
  const r = read(published); assert.ok(r); assert.equal(r.events.length, 25); assert.equal(r.collections.length, 5);
  assert.deepEqual([...new Set(r.events.map((e) => e.countryCode))].sort(), ["GB", "PT"]);
  for (const e of r.events) assert.ok(e.startDate >= "2027-01-01" && e.startDate < "2028-01-01", e.id);
});
test("the weekday printed by the organiser matches every date", () => {
  const source = JSON.parse(fs.readFileSync(path.join(root, "src/dados/comunidade.json"), "utf8")).events;
  let checked = 0;
  for (const e of source) { const w = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/.exec(e.rawDateText); if (!w) continue;
    assert.equal(new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(e.startDate + "T12:00:00Z")), w[1], e.id); checked++; }
  assert.ok(checked >= 20);
});
test("only public editorial fields leave the repository; no lists, codes or personal data", () => {
  const fields = new Set(published.events.flatMap(Object.keys));
  for (const f of ["verificationNote", "baseline_existing", "ownerOrganised", "rawDateText"]) assert.ok(!fields.has(f), f);
  assert.deepEqual([...new Set(published.collections.flatMap(Object.keys))].sort(), ["checked_on", "id", "markets", "note", "note_en", "publisher", "release", "source_url", "states", "title"]);
  assert.ok(!/"(?:cards|aliases|catalogue|moves|storeKey)"/.test(JSON.stringify(published)));
});
const library = JSON.parse(fs.readFileSync(path.join(root, "src/dados/biblioteca.json"), "utf8"));
test("no state implies a later one, and nothing pending is called ready", () => {
  for (const c of published.collections) { assert.deepEqual(Object.keys(c.states), ["discovered", "publisher_confirmed", "release_announced", "released", "checklist_complete", "images_verified", "importable"]);
    const e = library.entries.find((x) => x.id === c.id), ready = e.checklist.status === "ready" && !!e.catalogue;
    assert.ok(c.states.discovered && !c.states.images_verified, c.id); assert.equal(c.states.checklist_complete, ready && !e.checklist.waiting.length, c.id); assert.equal(c.states.importable, ready, c.id); }
  assert.deepEqual(published.collections.filter((c) => c.states.importable).map((c) => c.id), ["lib_paninififa365stickers2027", "lib_toppspremierleague202627", "lib_paniniefl202627", "lib_paninififa365adrenalyn2027"]);
  const red = published.collections.find((c) => /reddevils/.test(c.id)); assert.ok(red.states.release_announced && !red.states.released);
  const alone = clone(published); alone.collections[0].states.released = true; alone.collections[0].states.publisher_confirmed = false;
  assert.equal(read(alone).collections[0].states.publisher_confirmed, false);
});
test("an older, future-dated or foreign file never replaces what is already there", () => {
  assert.equal(read(published, published.revision + 1), null);
  assert.ok(read(published, published.revision));
  for (const change of [(x) => { x.schema_version = 2; }, (x) => { x.feed_id = "other"; }, (x) => { x.last_successful_source_check = "2027-03-01"; }, (x) => { x.last_successful_source_check = null; },
    (x) => { x.revision = 1.5; }, (x) => { x.editorial_scope = ["GB", "FR"]; }, (x) => { x.events = {}; }, (x) => { delete x.collections; }]) { const x = clone(published); change(x); assert.equal(read(x), null, String(change)); }
  for (const x of [null, [], "x", 3]) assert.equal(read(x), null);
});
test("one bad record rejects the whole file instead of hiding the gap", () => {
  for (const change of [(x) => { x.events[0].sourceURL = "http://inseguro.test/"; }, (x) => { x.events[0].countryCode = "ES"; }, (x) => { x.events[0].startDate = "2027-02-30"; },
    (x) => { x.events.push(clone(x.events[0])); }, (x) => { x.collections.push(clone(x.collections[0])); }, (x) => { x.collections[0].source_url = "javascript:alert(1)"; },
    (x) => { x.collections[0].states.released = "yes"; }, (x) => { delete x.collections[0].states.importable; }, (x) => { x.collections[0].markets = []; }, (x) => { x.collections[0].markets = ["US"]; },
    (x) => { x.collections[0].release = { precision: "day", value: "2027-01" }; }, (x) => { x.collections[0].title = ""; }]) { const x = clone(published); change(x); assert.equal(read(x), null, String(change)); }
});
test("market filter is explicit and independent of language", () => {
  const all = read(published).collections;
  assert.equal(feed.byMarket(all, "all").length, 5); assert.equal(feed.byMarket(all, "GB").length, 5); assert.equal(feed.byMarket(all, "PT").length, 2);
  assert.throws(() => feed.byMarket(all, "en"));
});
console.log(n + " information-feed groups passed.");
