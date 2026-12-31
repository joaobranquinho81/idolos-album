"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.resolve(__dirname, "../..");
const clone = (value) => JSON.parse(JSON.stringify(value));
const json = (value) => JSON.parse(JSON.stringify(value));
const source = (name) => fs.readFileSync(path.join(ROOT, "src/js", name), "utf8");
let externalReads = 0;
const context = vm.createContext({ URL, TextEncoder, Date, Intl, module: { exports: {} },
  fetch() { externalReads++; throw new Error("The directory model must never fetch."); } });
Object.defineProperty(context, "localStorage", { get() { externalReads++; throw new Error("The directory model must never access storage."); } });
vm.runInContext(source("02-catalogos.js"), context);
vm.runInContext(source("27-biblioteca-modelo.js"), context);
const model = vm.runInContext("CatalogueLibraryModel", context), catalogues = vm.runInContext("Catalogues", context);
const builtIns = [{ id: "idolos", title: "Ídolos 2026-27" }, { id: "mundial26", title: "Mundial 2026" }];
const options = (extra = {}) => ({ catalogues, builtIns, installedCatalogues: [], ...extra });
const seed = JSON.parse(fs.readFileSync(path.join(ROOT, "src/dados/biblioteca.json"), "utf8"));
const template = JSON.parse(fs.readFileSync(path.join(ROOT, "app/catalogue-template.json"), "utf8"));
const directory = (entries) => ({ schemaVersion: 1, updatedOn: "2026-12-31", entries });
function metadata() {
  return { id: "lib_fixture2027", title: "Coleção fictícia 2027", publisher: "Editora fictícia", season: "2026/27", edition: null, market: null,
    release: { status: "announced", precision: "unknown", value: null },
    source: { label: "Fixture source, not a real product", url: "https://example.org/release", checkedOn: "2026-12-31" },
    checklist: { status: "pending", baseTotal: null, optionalTotal: null, sourceURL: null },
    images: { status: "not_ready", sourceURL: null }, builtInId: null, catalogue: null,
    note: "Lista por validar.", note_en: "Checklist pending validation." };
}
function ready() {
  const definition = clone(template);
  definition.source = { label: "Fictional complete checklist fixture", url: "https://example.org/checklist", recordedOn: "2026-12-30" };
  return { ...metadata(), ...Object.fromEntries(["title", "publisher", "season", "edition", "market"].map((key) => [key, definition[key]])),
    release: { status: "announced", ...definition.release },
    checklist: { status: "ready", baseTotal: 4, optionalTotal: 2, sourceURL: definition.source.url }, catalogue: definition };
}
const buildOne = (entry, extra) => model.build(directory([entry]), options(extra));
function accepted(entry, extra) { const result = buildOne(entry, extra); assert.equal(result.ok, true, result.errors.join("\n")); return result.entries[0]; }
function rejected(entry, extra) { const result = buildOne(entry, extra); assert.equal(result.ok, false); assert.deepEqual(json(result.entries), []); return result; }

test("the pure browser API and Node export agree without storage, DOM or network services", () => {
  assert.equal(model, context.module.exports);
  assert.deepEqual(Object.keys(model).sort(), ["build", "filter", "labels", "safeSourceURL"].sort());
  assert.equal(externalReads, 0);
});

test("the real curated file opens only existing built-ins and never installs the five release records", () => {
  const input = clone(seed), before = JSON.stringify(input), result = model.build(input, options());
  assert.equal(result.ok, true, result.errors.join("\n"));
  assert.equal(result.entries.length, 7);
  assert.deepEqual(json(result.entries.map((entry) => entry.action.kind)), ["open_builtin", "open_builtin", ...Array(5).fill("unavailable")]);
  assert.deepEqual(json(result.entries.slice(0, 2).map((entry) => entry.action.collectionId)), ["idolos", "mundial26"]);
  assert.equal(result.entries.filter((entry) => entry.definition).length, 0);
  assert.ok(result.entries.slice(0, 5).every((entry) => entry.edition === null && entry.market === null));
  assert.ok(result.entries.slice(5).every((entry) => entry.edition === "Official Sticker Collection" && entry.market === "UK"));
  assert.ok(result.entries.every((entry) => entry.revision === null));
  assert.equal(JSON.stringify(input), before); assert.equal(Object.isFrozen(input), false);
  assert.equal(Object.isFrozen(result.entries[0].release), true); assert.equal(Object.isFrozen(result.entries), true);
  assert.equal(externalReads, 0);
});

test("unknown dates and year/month precision stay exact and never acquire a fabricated day", () => {
  for (const release of [
    { status: "released", precision: "unknown", value: null },
    { status: "announced", precision: "year", value: "2027" },
    { status: "announced", precision: "month", value: "2027-03" },
    { status: "announced", precision: "day", value: "2028-02-29" }
  ]) {
    const entry = accepted({ ...metadata(), release });
    assert.deepEqual(json(entry.release), release);
    assert.equal(entry.market, null); assert.equal(entry.edition, null);
    if (release.precision === "unknown") assert.equal(model.labels(entry, "en").date, "Date unconfirmed");
    if (release.precision === "month") assert.equal(model.labels(entry, "en").date, "Month stated: 2027-03");
    if (release.precision === "year") assert.equal(model.labels(entry, "pt").date, "Ano indicado: 2027");
  }
});

test("release status is explicit, not inferred from a past date, source country or English words", () => {
  const input = metadata(); input.title = "English collection"; input.release = { status: "announced", precision: "day", value: "2020-01-01" };
  input.source.url = "https://www.panini.co.uk/"; const entry = accepted(input);
  assert.equal(entry.release.status, "announced"); assert.equal(entry.market, null); assert.equal(entry.edition, null);
  assert.equal(model.filter([entry], { status: "released" }).length, 0);
  assert.equal(model.filter([entry], { status: "announced" }).length, 1);
});

test("a complete source-backed definition reaches review only through the existing validator and importer plan", () => {
  const input = ready(), before = JSON.stringify(input); let validates = 0, plans = 0;
  const authority = { validate(value) { validates++; return catalogues.validate(value); },
    plan(...args) { plans++; return catalogues.plan(...args); } };
  const entry = accepted(input, { catalogues: authority });
  assert.ok(validates > 0 && plans > 0);
  assert.deepEqual(json(entry.action), { kind: "review_import", reason: "ready_for_review", collectionId: input.catalogue.id, importAction: "add" });
  assert.deepEqual(json(entry.definition.cards.map((card) => card.code)), ["00", "F1", "POR 15", "A/B 2", "AU-1", "1P"]);
  assert.equal(entry.checklist.baseTotal, 4); assert.equal(entry.checklist.optionalTotal, 2);
  assert.equal(entry.revision, 1); assert.equal(entry.images.status, "not_ready");
  assert.equal(JSON.stringify(input), before); assert.equal(Object.isFrozen(input.catalogue), false);
  assert.equal(Object.isFrozen(entry.definition.cards), true); assert.equal(externalReads, 0);
});

test("totals, released status and a valid but unapproved checklist never manufacture an Add action", () => {
  const pending = metadata(); pending.release.status = "released"; pending.checklist.baseTotal = 586;
  const entry = accepted(pending);
  assert.equal(entry.definition, null); assert.equal(entry.action.kind, "unavailable");
  assert.equal(entry.checklist.optionalTotal, null);
  const attached = ready(); attached.checklist.status = "pending";
  assert.equal(accepted(attached).action.kind, "unavailable");
  const claimed = metadata(); claimed.checklist.status = "ready"; claimed.checklist.baseTotal = 586; claimed.checklist.sourceURL = "https://example.org/checklist";
  rejected(claimed);
});

test("source evidence and exact identity are required before a new checklist is ready", () => {
  for (const mutate of [
    (entry) => { entry.checklist.sourceURL = null; },
    (entry) => { entry.source.checkedOn = null; },
    (entry) => { entry.catalogue.source.url = null; },
    (entry) => { entry.checklist.sourceURL = "https://example.org/another-edition"; },
    (entry) => { entry.edition = null; },
    (entry) => { entry.market = "Another market"; },
    (entry) => { entry.publisher = "Another publisher"; }
  ]) { const entry = ready(); mutate(entry); rejected(entry); }
  rejected(ready(), { catalogues: undefined });
});

test("the existing validator rejects malformed definitions and exact-code duplicates", () => {
  for (const mutate of [
    (entry) => entry.catalogue.cards.push(clone(entry.catalogue.cards[0])),
    (entry) => { entry.catalogue.cards[0].code = " POR 15"; },
    (entry) => { entry.catalogue.cards[0].section = "missing"; },
    (entry) => { entry.catalogue.revision = 0; },
    (entry) => { entry.catalogue.cards[0].image = { status: "provided", url: "javascript:alert(1)" }; }
  ]) { const entry = ready(); mutate(entry); rejected(entry); }
});

test("base and optional totals come from exact section membership and reject contradictory claims", () => {
  const entry = ready(); entry.checklist.baseTotal = null; entry.checklist.optionalTotal = null;
  assert.equal(accepted(entry).checklist.baseTotal, 4);
  assert.equal(accepted(entry).checklist.optionalTotal, 2);
  for (const key of ["baseTotal", "optionalTotal"]) { const bad = ready(); bad.checklist[key] = 980; rejected(bad); }
  const unusual = ready(); unusual.catalogue.cards.push({ code: 'A "quote"; 7', section: "extras", name: "", club: "", image: { status: "none", url: null } });
  unusual.checklist.optionalTotal = 3;
  assert.equal(accepted(unusual).definition.cards.at(-1).code, 'A "quote"; 7');
});

test("image readiness is independent of release/checklist readiness and does not fetch images", () => {
  const partial = metadata(); partial.images = { status: "partial", sourceURL: "https://example.org/previews" };
  assert.equal(accepted(partial).action.kind, "unavailable");
  const falseReady = ready(); falseReady.images = { status: "ready", sourceURL: "https://example.org/images" }; rejected(falseReady);
  const complete = ready(); complete.images = { status: "ready", sourceURL: "https://example.org/images" };
  complete.catalogue.cards.forEach((card, index) => { card.image = { status: "provided", url: "https://example.org/images/" + index + ".jpg" }; });
  const entry = accepted(complete);
  assert.equal(entry.images.status, "ready"); assert.equal(entry.release.status, "announced");
  assert.equal(entry.action.kind, "review_import"); assert.equal(externalReads, 0);
});

test("already installed editions and compatible higher revisions use authoritative duplicate/update plans", () => {
  const original = ready(), validated = catalogues.validate(original.catalogue).value;
  const duplicate = accepted(original, { installedCatalogues: [validated] });
  assert.equal(duplicate.action.kind, "already_added"); assert.equal(duplicate.action.collectionId, validated.id);
  assert.equal(duplicate.action.importAction, "duplicate");
  const update = ready(); update.catalogue.revision = 2; update.catalogue.cards[0].name = "Corrected fixture name";
  const entry = accepted(update, { installedCatalogues: [validated] });
  assert.equal(entry.action.kind, "review_import"); assert.equal(entry.action.importAction, "update");
  assert.equal(model.labels(entry, "en").action, "Review update");
  assert.equal(validated.cards[0].name, original.catalogue.cards[0].name);
});

test("editorial release status and date corrections leave the installed catalogue revision and swap identity unchanged", () => {
  const original = ready(), installed = catalogues.validate(original.catalogue).value;
  const before = JSON.stringify(installed), marker = catalogues.collection(installed).mark;
  original.release = { status: "announced", precision: "month", value: "2027-01" };
  const prior = accepted(original, { installedCatalogues: [installed] });
  assert.equal(prior.action.kind, "already_added");
  const corrected = clone(original);
  corrected.release = { status: "released", precision: "day", value: "2026-12-30" };
  const entry = accepted(corrected, { installedCatalogues: [installed], previousEntries: [prior] });
  assert.deepEqual(json(entry.release), corrected.release);
  assert.equal(entry.action.kind, "already_added");
  assert.equal(entry.action.importAction, "duplicate");
  assert.equal(entry.revision, installed.revision);
  assert.deepEqual(json(entry.definition.release), { precision: "unknown", value: null });
  assert.equal(catalogues.collection(entry.definition).mark, marker);
  assert.equal(JSON.stringify(entry.definition), before);
  assert.equal(JSON.stringify(installed), before);
  assert.equal(externalReads, 0);
});

test("same/lower revisions and removal of existing codes stay unavailable without changing installed definitions", () => {
  const original = ready(), validated = catalogues.validate(original.catalogue).value, before = JSON.stringify(validated);
  for (const mutate of [
    (entry) => { entry.catalogue.cards[0].name = "Changed without a new revision"; },
    (entry) => { entry.catalogue.revision = 2; entry.catalogue.cards.splice(0, 1); entry.checklist.baseTotal = 3; },
    (entry) => { entry.catalogue.revision = 2; entry.catalogue.edition = "Another edition"; entry.edition = "Another edition"; }
  ]) {
    const next = ready(); mutate(next);
    const entry = accepted(next, { installedCatalogues: [validated] });
    assert.equal(entry.action.kind, "unavailable"); assert.equal(entry.action.reason, "import_conflict");
  }
  assert.equal(JSON.stringify(validated), before); assert.equal(externalReads, 0);
});

test("stable directory IDs retain known edition/market and targets across revisions", () => {
  const first = accepted(ready());
  for (const mutate of [
    (entry) => { entry.edition = entry.catalogue.edition = "Another edition"; },
    (entry) => { entry.market = entry.catalogue.market = "Another market"; },
    (entry) => { entry.catalogue.id = "cat_otherfixture"; },
    (entry) => { entry.catalogue.revision = 2; entry.catalogue.cards.splice(0, 1); entry.checklist.baseTotal = 3; }
  ]) { const next = ready(); mutate(next); rejected(next, { previousEntries: [first] }); }
  const update = ready(); update.catalogue.revision = 2; update.catalogue.cards[0].name = "Corrected fixture name";
  assert.equal(accepted(update, { previousEntries: [first] }).id, first.id);
  const unknown = accepted(metadata()), refined = metadata(); refined.edition = "Confirmed fixture edition"; refined.market = "Confirmed fixture market";
  assert.equal(accepted(refined, { previousEntries: [unknown] }).id, unknown.id);
});

test("duplicate directory IDs/targets and forged or unavailable built-in IDs fail closed", () => {
  for (const entries of [[metadata(), metadata()], [ready(), { ...ready(), id: "lib_another" }]]) assert.equal(model.build(directory(entries), options()).ok, false);
  const builtin = clone(seed.entries[0]);
  rejected(builtin, { builtIns: [] });
  builtin.builtInId = "cforeign"; rejected(builtin, { builtIns: [{ id: "cforeign", title: builtin.title }] });
  rejected(ready(), { previousEntries: [null] });
  rejected(ready(), { previousEntries: [accepted(ready()), accepted(ready())] });
});

test("strict civil dates reject rollover and mismatched or invented date precision", () => {
  for (const release of [
    { status: "announced", precision: "day", value: "2027-02-29" },
    { status: "announced", precision: "day", value: "01-27" },
    { status: "announced", precision: "month", value: "2027-13" },
    { status: "announced", precision: "unknown", value: "2027" },
    { status: "announced", precision: "year", value: "0000" }
  ]) rejected({ ...metadata(), release });
  const futureCheck = metadata(); futureCheck.source.checkedOn = "2027-01-01"; rejected(futureCheck);
  const noSource = metadata(); noSource.source.url = null; rejected(noSource);
});

test("unsafe links, executable metadata, accessors and reserved keys cannot become catalogue data", () => {
  for (const url of ["javascript:alert(1)", "data:text/html,x", "http://example.org/", "https://u:p@example.org/",
    "https://@example.org/", "https://127.0.0.1/", "https://0x7f000001/", "https://[::1]/", "https://example.local/",
    "https://example.internal/", "https://example.test/", "https://example.org:8443/", "https://example.org/#script",
    "https://example.org/\nscript", " https://example.org/"]) {
    assert.equal(model.safeSourceURL(url), "", url); const entry = metadata(); entry.source.url = url; rejected(entry);
  }
  assert.equal(model.safeSourceURL("HTTPS://EXAMPLE.ORG:443/list"), "https://example.org/list");
  for (const patch of [{ title: "<img src=x onerror=alert(1)>" }, { note: "Hidden\u202e text" }, { action: { kind: "review_import" } }, { extra: () => true }]) rejected({ ...metadata(), ...patch });
  const reserved = JSON.parse('{"schemaVersion":1,"updatedOn":"2026-12-31","entries":[],"__proto__":{}}');
  assert.equal(model.build(reserved, options()).ok, false);
  let reads = 0; const accessor = directory([metadata()]);
  Object.defineProperty(accessor.entries[0], "title", { enumerable: true, get() { reads++; throw new Error("Do not execute metadata"); } });
  assert.equal(model.build(accessor, options()).ok, false); assert.equal(reads, 0);
  const circular = directory([]); circular.entries.push(circular); assert.equal(model.build(circular, options()).ok, false);
});

test("PT/EN labels preserve editorial notes, exact edition names and honest readiness", () => {
  const unknown = accepted(metadata()), pt = model.labels(unknown, "pt"), en = model.labels(unknown, "en");
  assert.deepEqual(Object.keys(pt).sort(), ["release", "checklist", "images", "date", "edition", "market", "action", "reason", "note"].sort());
  assert.equal(pt.note, "Lista por validar."); assert.equal(en.note, "Checklist pending validation.");
  assert.equal(pt.edition, "Edição por confirmar"); assert.equal(en.market, "Market unconfirmed");
  const exact = accepted(ready()); assert.equal(model.labels(exact, "en").edition, exact.definition.edition);
  assert.equal(model.labels(exact, "en").checklist, "Checklist ready"); assert.equal(model.labels(exact, "en").images, "Images not ready");
  assert.match(model.labels(exact, "en").reason, /after you review and confirm/);
});

test("filters are accent-insensitive, stable and nonmutating and do not create collection records", () => {
  const built = model.build(clone(seed), options()); assert.equal(built.ok, true);
  const entries = json(built.entries), before = JSON.stringify(entries);
  assert.equal(model.filter(entries, { query: "idolos" })[0].id, "lib_idolos202627");
  assert.equal(model.filter(entries, { status: "available" }).length, 2);
  assert.deepEqual(json(model.filter(entries, { status: "checklist_pending" }).map((entry) => entry.id)),
    ["lib_paninififa365stickers2027", "lib_paninififa365adrenalyn2027", "lib_toppsreddevils202627", "lib_toppspremierleague202627", "lib_paniniefl202627"]);
  assert.equal(model.filter(entries, { status: "announced" }).length, 1);
  assert.equal(model.filter(entries, { status: "released" }).length, 4);
  assert.equal(model.filter(entries, { status: "images_ready" }).length, 0);
  assert.equal(model.filter(entries, { query: "unmatched" }).length, 0);
  assert.equal(JSON.stringify(entries), before); assert.equal(Object.isFrozen(entries[0]), false);
  assert.throws(() => model.filter(entries, { status: "new" }));
  assert.equal(externalReads, 0);
});
