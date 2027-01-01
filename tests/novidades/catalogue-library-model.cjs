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
  assert.deepEqual(Object.keys(model).sort(), ["build", "byYear", "filter", "labels", "matches", "merge", "readiness", "safeSourceURL", "yearOf", "years"].sort());
  assert.equal(externalReads, 0);
});

test("the real curated file offers the two built-ins and nine lists; only the release without a list keeps waiting", () => {
  const input = clone(seed), before = JSON.stringify(input), result = model.build(input, options());
  assert.equal(result.ok, true, result.errors.join("\n"));
  const kinds = (kind) => json(result.entries.filter((entry) => entry.action.kind === kind).map((entry) => entry.id));
  assert.equal(result.entries.length, 12);
  assert.deepEqual(json(result.entries.slice(0, 2).map((entry) => entry.action.collectionId)), ["idolos", "mundial26"]);
  assert.deepEqual(kinds("open_builtin"), ["lib_idolos202627", "lib_mundial2026"]);
  assert.deepEqual(kinds("review_import"), ["lib_paninififa365stickers2027", "lib_paninifutebol202526", "lib_paniniidolos202526", "lib_paninififa365stickers2026",
    "lib_toppspremierleague202627", "lib_paniniwsl202627", "lib_toppsweuro2025", "lib_paniniefl202627", "lib_paninififa365adrenalyn2027"]);
  assert.deepEqual(kinds("unavailable"), ["lib_toppsreddevils202627"]);
  assert.equal(result.entries.filter((entry) => entry.definition).length, 0);          // the lists are separate files, read only when asked for
  for (const entry of result.entries.filter((e) => e.reference)) {
    const definition = JSON.parse(fs.readFileSync(path.join(ROOT, "src/dados", entry.reference.file), "utf8"));
    assert.deepEqual(json(model.matches(entry, definition, catalogues).errors), [], entry.id);
    assert.ok(definition.cards.every((card) => !("name" in card) && !("club" in card) && !("image" in card)), entry.id + ": codes only in the public repository");
  }
  assert.ok(result.entries.every((entry) => entry.countries.length && entry.countries.every((c) => ["GB", "PT"].includes(c))));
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
  assert.deepEqual(Object.keys(pt).sort(), ["readiness", "release", "checklist", "images", "date", "edition", "market", "action", "reason", "note", "evidence", "waiting"].sort());
  assert.equal(pt.note, "Lista por validar."); assert.equal(en.note, "Checklist pending validation.");
  assert.equal(pt.edition, "Edição por confirmar"); assert.equal(en.market, "Market unconfirmed");
  const exact = accepted(ready()); assert.equal(model.labels(exact, "en").edition, exact.definition.edition);
  assert.equal(model.labels(exact, "en").checklist, "Checklist ready"); assert.equal(model.labels(exact, "en").images, "Images not ready");
  assert.match(model.labels(exact, "en").reason, /after you review and confirm/);
});

test("a main collection may be used while its extras wait, and the card says both", () => {
  const entry = ready(); Object.assign(entry.checklist, { evidence: "two_lists", waiting: [{ name: "Edições limitadas", name_en: "Limited editions", total: 12 }, { name: "Autógrafos", name_en: "Autographs", total: null }] });
  const one = accepted(entry); assert.equal(one.action.kind, "review_import"); assert.equal(model.readiness(one), "ready");
  assert.match(model.labels(one, "pt").checklist, /^Coleção principal pronta/); assert.match(model.labels(one, "en").checklist, /^Main collection ready/);
  assert.equal(model.labels(one, "pt").evidence, "Duas listas independentes com os mesmos códigos"); assert.equal(model.labels(one, "pt").waiting, "Edições limitadas (12), Autógrafos"); assert.equal(model.labels(one, "en").waiting, "Limited editions (12), Autographs");
  const whole = ready(); Object.assign(whole.checklist, { evidence: "publisher", waiting: [] }); assert.equal(model.labels(accepted(whole), "pt").checklist, "Lista pronta"); assert.equal(model.labels(accepted(whole), "pt").waiting, "");
  assert.equal(model.labels(accepted(ready()), "pt").evidence, "");
  for (const bad of [{ evidence: "a friend" }, { waiting: "LE" }, { waiting: [{ name: "LE" }] }, { waiting: [{ name: "<b>LE</b>", name_en: "LE", total: 1 }] }, { waiting: [{ name: "LE", name_en: "LE", total: 0 }] }, { waiting: Array(13).fill({ name: "LE", name_en: "LE", total: 1 }) }]) {
    const e = ready(); Object.assign(e.checklist, bad); rejected(e); }
  const early = metadata(); early.checklist.evidence = "two_lists"; rejected(early);                        // a list that still waits cannot claim proof
});
test("extras that arrive later are an update with more codes: nothing the collector has is touched", () => {
  const first = ready(), have = catalogues.validate(first.catalogue).value, next = clone(first); next.catalogue.revision = first.catalogue.revision + 1;
  next.catalogue.sections.push({ id: "limitadas", name: "Edições limitadas", kind: "optional" }); next.catalogue.cards.push({ code: "LE-AB", section: "limitadas" }); next.checklist.optionalTotal += 1;
  const one = accepted(next, { installedCatalogues: [have] }); assert.deepEqual([one.action.kind, one.action.importAction], ["review_import", "update"]);
  const plan = catalogues.plan(next.catalogue, [have], []); assert.equal(plan.ok, true); assert.deepEqual(json(plan.diff.addedCodes), ["LE-AB"]);
});
test("filters are accent-insensitive, stable and nonmutating and do not create collection records", () => {
  const built = model.build(clone(seed), options()); assert.equal(built.ok, true);
  const entries = json(built.entries), before = JSON.stringify(entries);
  assert.equal(model.filter(entries, { query: "idolos" })[0].id, "lib_idolos202627");
  assert.equal(model.filter(entries, { status: "available" }).length, 11);
  assert.deepEqual(json(model.filter(entries, { status: "checklist_pending" }).map((entry) => entry.id)),
    ["lib_toppsreddevils202627"]);
  assert.equal(model.filter(entries, { status: "announced" }).length, 1);
  assert.equal(model.filter(entries, { status: "released" }).length, 9);
  assert.equal(model.filter(entries, { status: "images_ready" }).length, 0);
  assert.equal(model.filter(entries, { query: "unmatched" }).length, 0);
  assert.equal(JSON.stringify(entries), before); assert.equal(Object.isFrozen(entries[0]), false);
  assert.throws(() => model.filter(entries, { status: "new" }));
  assert.equal(externalReads, 0);
});

// ---- Complete lists kept in files of their own ----
function referenced(change = (x) => x) {
  const whole = ready(), definition = whole.catalogue;
  return { definition, entry: change({ ...whole, catalogue: { file: "catalogos/" + definition.id + ".json", id: definition.id, revision: definition.revision } }) };
}
test("a list kept in its own file can be added, and never while its identity, size or source is unstated", () => {
  const { entry } = referenced(), built = accepted(entry);
  assert.deepEqual(json(built.action), { kind: "review_import", reason: "ready_for_review", collectionId: entry.catalogue.id, importAction: "add" });
  assert.equal(built.definition, null); assert.equal(built.revision, 1); assert.deepEqual(json(built.reference), entry.catalogue);
  for (const change of [
    (e) => { e.catalogue.file = "https://example.org/list.json"; }, (e) => { e.catalogue.file = "catalogos/../config.json"; },
    (e) => { e.catalogue.file = "catalogos/cat_anotherone.json"; }, (e) => { e.catalogue.revision = 0; }, (e) => { e.catalogue.extra = 1; },
    (e) => { e.checklist.baseTotal = null; }, (e) => { e.checklist.optionalTotal = null; }, (e) => { e.checklist.sourceURL = null; },
    (e) => { e.edition = null; }, (e) => { e.market = null; }, (e) => { e.source.checkedOn = null; }
  ]) rejected(referenced((e) => { change(e); return e; }).entry);
  const waiting = referenced((e) => { e.checklist.status = "pending"; return e; }).entry;
  assert.equal(accepted(waiting).action.kind, "unavailable");
});
test("an installed list is recognised by id and revision, without reading the file", () => {
  const { entry, definition } = referenced(), installed = catalogues.validate(definition).value;
  const action = (installedCatalogues, e = entry) => json(accepted(e, { installedCatalogues }).action);
  assert.deepEqual(action([installed]), { kind: "already_added", reason: "already_added", collectionId: definition.id, importAction: "duplicate" });
  const newer = clone(entry); newer.catalogue.revision = 2;
  assert.equal(action([installed], newer).importAction, "update");
  const later = catalogues.validate({ ...clone(definition), revision: 3 }).value;
  assert.equal(action([later], newer).kind, "already_added");                              // a newer list on the phone is never replaced by an older one
  const other = catalogues.validate({ ...clone(definition), market: "Another market" }).value;
  assert.equal(action([other]).reason, "import_conflict");
  const same = catalogues.validate({ ...clone(definition), id: "cat_samealbumelsewhere" }).value;
  assert.equal(action([same]).reason, "import_conflict");                                 // the same album under another identifier is not added twice
});
test("the file that arrives must be exactly the list that was announced", () => {
  const { entry, definition } = referenced(), built = accepted(entry);
  assert.equal(model.matches(built, clone(definition), catalogues).ok, true);
  for (const change of [(d) => { d.revision = 2; }, (d) => { d.id = "cat_anotheralbum"; }, (d) => { d.season = "1999"; }, (d) => { d.market = "Mars"; },
    (d) => { d.source.url = "https://example.org/elsewhere"; }, (d) => { d.cards.pop(); }, (d) => { d.cards[1].code = d.cards[0].code; }, (d) => { d.sections = []; }]) {
    const bad = clone(definition); change(bad);
    const result = model.matches(built, bad, catalogues);
    assert.equal(result.ok, false); assert.equal(result.definition, null);
  }
  assert.equal(model.matches(built, "<!doctype html>", catalogues).ok, false);
});

// ---- Countries, kinds and readiness ----
test("countries and kind are explicit; stickers and cards of the same name stay two collections", () => {
  assert.deepEqual(json(accepted(metadata()).countries), []);                             // not inferred from the address or the language
  for (const countries of [[], ["FR"], ["GB", "GB"], "GB"]) rejected({ ...metadata(), countries });
  rejected({ ...metadata(), format: "box" });
  const stickers = { ...metadata(), id: "lib_samename1", format: "stickers", countries: ["GB"] }, cards = { ...stickers, id: "lib_samename2", format: "cards" };
  const both = model.build(directory([stickers, cards]), options());
  assert.equal(both.ok, true, both.errors.join("\n")); assert.equal(both.entries.length, 2);
  assert.equal(model.build(directory([stickers, { ...stickers, id: "lib_samename3", title: "  coleção FICTÍCIA  2027 " }]), options()).ok, false);
});
test("readiness has three levels and does not depend on the release", () => {
  assert.equal(model.readiness(accepted(metadata())), "discovered");
  assert.equal(model.readiness(accepted({ ...metadata(), release: { status: "released", precision: "unknown", value: null } })), "discovered");
  const complete = accepted(referenced((e) => { e.release = { status: "announced", precision: "unknown", value: null }; return e; }).entry);
  assert.equal(model.readiness(complete), "ready");                                       // complete codes, no photographs
  assert.equal(model.labels(complete, "pt").readiness, "Pronta para colecionar"); assert.equal(model.labels(complete, "en").readiness, "Ready to collect");
  const pictured = metadata(); pictured.images = { status: "ready", sourceURL: "https://example.org/pictures" };
  assert.equal(model.readiness(accepted(pictured)), "discovered");                        // photographs never replace the list
  const visual = referenced((e) => { e.images = { status: "ready", sourceURL: "https://example.org/pictures" }; return e; }).entry;
  assert.equal(model.readiness(accepted(visual)), "visual");
});
test("joining pages keeps the first record of every collection, whatever repeats", () => {
  const list = (ids) => ids.map((id) => accepted({ ...metadata(), id, title: id }));
  const first = list(["lib_one", "lib_two"]), again = list(["lib_two", "lib_three"]), { entry } = referenced();
  const a = accepted({ ...entry, id: "lib_listone" }), b = accepted({ ...entry, id: "lib_listtwo" });
  assert.deepEqual(json(model.merge([first, again, first, [a], [b]]).map((e) => e.id)), ["lib_one", "lib_two", "lib_three", "lib_listone"]);
  const renamed = accepted({ ...metadata(), id: "lib_onecopy", title: "LIB_ONE" });
  assert.equal(model.merge([first, [renamed]]).length, 2);                                // the same album under another identifier
});
test("Portugal and United Kingdom are filters of their own", () => {
  const entries = [["lib_pt", ["PT"]], ["lib_gb", ["GB"]], ["lib_both", ["GB", "PT"]], ["lib_none"]].map(([id, countries]) => accepted({ ...metadata(), id, title: id, ...(countries ? { countries } : {}) }));
  const shown = (status) => json(model.filter(entries, { status }).map((e) => e.id));
  assert.deepEqual(shown("country_pt"), ["lib_pt", "lib_both"]); assert.deepEqual(shown("country_gb"), ["lib_gb", "lib_both"]);
});
test("every real directory page is valid, and no collection appears twice in the whole library", () => {
  const folder = path.join(ROOT, "app/diretorio"), index = JSON.parse(fs.readFileSync(path.join(folder, "indice.json"), "utf8"));
  const pages = index.pages.map((name) => model.build(JSON.parse(fs.readFileSync(path.join(folder, name), "utf8")), options()));
  for (const page of pages) { assert.equal(page.ok, true, page.errors.join("\n")); assert.ok(page.entries.length <= 60); }
  const everything = [model.build(clone(seed), options()).entries, ...pages.map((page) => page.entries)];
  assert.equal(pages.reduce((n, page) => n + page.entries.length, 0), index.total);
  assert.equal(model.merge(everything).length, everything.flat().length);
  assert.ok(everything.flat().every((entry) => entry.countries.length));
});
test("a collection belongs to the later year of its season", () => {
  const year = (season) => model.yearOf(accepted({ ...metadata(), season }));
  assert.equal(year("2026/27"), 2027); assert.equal(year("2026-27"), 2027); assert.equal(year("2026/2027"), 2027); assert.equal(year("1999/00"), 2000);
  assert.equal(year("2026"), 2026); assert.equal(year("Época 2025/26"), 2026); assert.equal(year("por confirmar"), null); assert.equal(year("12345"), null);
});
test("country and year narrow the library; years come newest first and the unknown one last", () => {
  const entries = [["lib_a", "2025/26", ["PT"]], ["lib_b", "2026/27", ["GB"]], ["lib_c", "por confirmar", ["PT"]], ["lib_d", "2027", ["GB", "PT"]], ["lib_e", "2026", ["PT"]]]
    .map(([id, season, countries]) => accepted({ ...metadata(), id, title: id, season, countries }));
  const shown = (options) => json(model.filter(entries, options).map((e) => e.id));
  assert.deepEqual(json(model.years(entries)), [2027, 2026, null]);
  assert.deepEqual(json(model.byYear(entries).map((e) => e.id)), ["lib_b", "lib_d", "lib_a", "lib_e", "lib_c"]);      // newest year first, the given order inside a year
  assert.deepEqual(shown({ country: "PT" }), ["lib_a", "lib_c", "lib_d", "lib_e"]); assert.deepEqual(shown({ country: "GB" }), ["lib_b", "lib_d"]);
  assert.deepEqual(shown({ country: "all", year: 2026 }), ["lib_a", "lib_e"]); assert.deepEqual(shown({ country: "PT", year: 2027 }), ["lib_d"]);
  assert.deepEqual(shown({ year: "none" }), ["lib_c"]); assert.deepEqual(shown({ year: "all" }), ["lib_a", "lib_b", "lib_c", "lib_d", "lib_e"]);
  assert.deepEqual(json(model.years(model.filter(entries, { country: "GB" }))), [2027]);
  assert.throws(() => model.filter(entries, { country: "FR" }), /country/); assert.throws(() => model.filter(entries, { year: "soon" }), /year/);   // errors of the page's own world
  const year = (season) => model.yearOf({ season });
  assert.equal(year("2026/1927"), 2026);                                    // only a two-figure second year is completed with the century
  assert.equal(year("1900"), 1900); assert.doesNotThrow(() => model.filter(entries, { year: 1900 }));                  // every year that can be read can also be chosen
});
