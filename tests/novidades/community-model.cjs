"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const sourcePath = path.join(__dirname, "../../src/js/23-comunidade-modelo.js");
const source = fs.readFileSync(sourcePath, "utf8");
const sandbox = { module: { exports: {} }, URL, TextEncoder, Intl, Date };
vm.createContext(sandbox); vm.runInContext(source, sandbox, { filename: sourcePath });
const model = sandbox.module.exports;
const fixtureRoot = path.resolve(__dirname, "data");
const seed = JSON.parse(fs.readFileSync(path.join(fixtureRoot, "events-seed.json"), "utf8")).events;
const pending = JSON.parse(fs.readFileSync(path.join(fixtureRoot, "events-pending.json"), "utf8")).events;
const clone = (x) => JSON.parse(JSON.stringify(x));
const plain = (x) => JSON.parse(JSON.stringify(x));
const unfold = (ics) => ics.replace(/\r\n[ \t]/g, "");
let passed = 0;
function test(name, fn) { fn(); passed++; console.log("PASS " + name); }

test("same lexical browser API and Node export; no browser services required", () => {
  assert.equal(vm.runInContext("CommunityModel", sandbox), model);
  assert.deepEqual(Object.keys(model).sort(), ["safeSourceURL", "validEvents", "filterEvents", "dateLabel", "shareText", "calendar"].sort());
});

test("five verified seeds retained exactly by ID and five pending records excluded", () => {
  const before = JSON.stringify(seed.concat(pending));
  const out = model.validEvents(seed.concat(pending));
  assert.equal(out.length, 5);
  assert.deepEqual(plain(out.map((x) => x.id)), seed.map((x) => x.id));
  assert.equal(JSON.stringify(seed.concat(pending)), before);
  assert.equal(model.validEvents(null).length, 0);
});

test("unverified, cancelled, incomplete and imprecise records fail closed", () => {
  for (const patch of [{ verificationStatus: "pending" }, { calendarEligible: false }, { status: "cancelled" },
    { datePrecision: "month" }, { startDate: "31 January" }, { title: " " }, { organiser: null },
    { city: "" }, { venue: "" }, { countryCode: "US" }, { id: "bad\nUID:attack" }, { startTime: "09:30" }]) {
    assert.equal(model.validEvents([{ ...clone(seed[0]), ...patch }]).length, 0, JSON.stringify(patch));
  }
});

test("strict civil dates reject rollover, absent years and inconsistent ranges", () => {
  for (const patch of [{ startDate: "2027-02-29", endDateInclusive: "2027-02-29" },
    { startDate: "2027-04-31", endDateInclusive: "2027-04-31" },
    { startDate: "01-31", endDateInclusive: "01-31" },
    { startDate: "2027-03-02", endDateInclusive: "2027-03-01", datePrecision: "range" },
    { startDate: "2027-01-31", endDateInclusive: "2027-02-01", datePrecision: "day" },
    { capturedOn: "2026-02-30" }]) assert.equal(model.validEvents([{ ...clone(seed[0]), ...patch }]).length, 0);
  const leap = { ...clone(seed[0]), startDate: "2028-02-29", endDateInclusive: "2028-02-29" };
  assert.equal(model.validEvents([leap]).length, 1);
  assert.ok(unfold(model.calendar(leap)).includes("DTEND;VALUE=DATE:20280301\r\n"));
});

test("source links canonicalise HTTPS and reject unsafe or nonpublic hosts", () => {
  assert.equal(model.safeSourceURL("HTTPS://WWW.UKCARDSHOWS.CO.UK:443/tickets"), "https://www.ukcardshows.co.uk/tickets");
  for (const url of ["javascript:alert(1)", "data:text/html,test", "http://www.ukcardshows.co.uk/", "https://user:pass@www.ukcardshows.co.uk/",
    "https://@www.ukcardshows.co.uk/", "https://localhost/", "https://album.local/", "https://news.internal/", "https://example.com/",
    "https://show.invalid/", "https://127.0.0.1/", "https://10.0.0.1/", "https://192.168.1.1/", "https://169.254.169.254/",
    "https://2130706433/", "https://0x7f000001/", "https://[::1]/", "https://[2001:4860:4860::8888]/", "https://192.0.2.1/",
    "https://www.ukcardshows.co.uk:8443/", "https://www.ukcardshows.co.uk/\nATTENDEE:bad", " https://www.ukcardshows.co.uk/"]) {
    assert.equal(model.safeSourceURL(url), "", url);
    assert.equal(model.validEvents([{ ...clone(seed[0]), sourceURL: url }]).length, 0, url);
  }
});

test("duplicates do not multiply entries and conflicting same-ID records are excluded", () => {
  assert.equal(model.validEvents([seed[0], clone(seed[0])]).length, 1);
  assert.equal(model.validEvents([seed[0], { ...clone(seed[0]), venue: "Another venue" }, clone(seed[0])]).length, 0);
});

test("filtering is stable, accent-insensitive and isolated from input arrays", () => {
  const input = seed.slice().reverse(), before = JSON.stringify(input);
  assert.deepEqual(plain(model.filterEvents(input).map((x) => x.id)), seed.map((x) => x.id));
  assert.equal(model.filterEvents(input, { country: "PT", query: "CoÍmBrA mercatus" })[0].id, seed[4].id);
  assert.equal(model.filterEvents(input, { country: "GB" }).length, 4);
  assert.equal(model.filterEvents(input, { savedOnly: true, savedIds: [seed[2].id] })[0].id, seed[2].id);
  assert.equal(model.filterEvents(input, { savedOnly: true, savedIds: [] }).length, 0);
  assert.equal(JSON.stringify(input), before);
});

test("today is optional, ongoing events remain visible and past filtering is explicit", () => {
  assert.equal(model.filterEvents(seed).length, 5);
  assert.equal(model.filterEvents(seed, { today: "2027-02-13" }).length, 4);
  assert.equal(model.filterEvents(seed, { today: "2027-02-13" })[0].id, seed[1].id);
  assert.equal(model.filterEvents(seed, { today: "2028-01-01" }).length, 0);
  assert.equal(model.filterEvents(seed, { today: "2028-01-01", includePast: true }).length, 5);
  assert.throws(() => model.filterEvents(seed, { today: "2027-02-30" }));
  assert.throws(() => model.filterEvents(seed, { country: "UK" }));
});

test("Portuguese and English date labels retain year and true date-only ranges", () => {
  assert.equal(model.dateLabel(seed[0]), "31 jan. 2027");
  assert.equal(model.dateLabel(seed[1]), "12–14 fev. 2027");
  assert.equal(model.dateLabel(seed[0], "pt"), "31 jan. 2027");
  assert.equal(model.dateLabel(seed[0], "en"), "31 Jan 2027");
  assert.equal(model.dateLabel(seed[1], "en"), "12–14 Feb 2027");
  const crossing = { ...clone(seed[1]), startDate: "2027-12-31", endDateInclusive: "2028-01-02" };
  assert.equal(model.dateLabel(crossing), "31 dez. 2027 – 2 jan. 2028");
  assert.equal(model.dateLabel(crossing, "en"), "31 Dec 2027 – 2 Jan 2028");
  assert.equal(model.dateLabel(seed[0], "unsupported"), model.dateLabel(seed[0]));
});

test("share text contains the organiser source and no private app URL or inventory", () => {
  const e = { ...clone(seed[0]), secret: "private-share-key", holdings: { "POR 2": 2 }, appURL: "https://private.example.org/" };
  const text = model.shareText(e);
  for (const part of [e.title, "31 jan. 2027", e.venue, "Reino Unido", "Fonte consultada em 2026-12-31", e.sourceURL, "Confirma horários e bilhetes com o organizador."]) assert.ok(text.includes(part));
  assert.ok(model.shareText(seed[4]).includes("Portugal"));
  assert.ok(!text.includes("private-share-key") && !text.includes("private.example.org") && !text.includes("POR 2"));
  const english = model.shareText(e, "en");
  for (const part of [e.title, "31 Jan 2027", e.venue, "United Kingdom", "Organiser: " + e.organiser, "Source checked on 2026-12-31", e.sourceURL, "Confirm opening times and tickets with the organiser."]) assert.ok(english.includes(part));
  assert.ok(!english.includes("private-share-key") && !english.includes("private.example.org") && !english.includes("POR 2"));
  const ptSource = model.shareText(seed[4], "en");
  assert.ok(ptSource.includes(seed[4].title) && ptSource.includes(seed[4].organiser) && ptSource.includes(seed[4].venue));
  assert.equal(model.shareText(e, "pt"), text);
});

test("calendar preserves stable UID, source, check date and exclusive range end", () => {
  const raw = model.calendar(seed[1]), ics = unfold(raw);
  for (const part of ["UID:" + seed[1].id + "@collectibles.local\r\n", "DTSTART;VALUE=DATE:20270212\r\n", "DTEND;VALUE=DATE:20270215\r\n",
    "DTSTAMP:20261231T120000Z\r\n", "SEQUENCE:0\r\n", "URL:" + seed[1].sourceURL + "\r\n", "não é uma reserva", "inscrição ou convite", "não se atualiza automaticamente"]) assert.ok(ics.includes(part), part);
  assert.equal(raw, model.calendar(clone(seed[1])));
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 1);
  assert.ok(!/^(?:ATTENDEE|ORGANIZER|RRULE|BEGIN:VALARM)[;:]/m.test(ics));
  const changed = { ...clone(seed[1]), startDate: "2027-02-19", endDateInclusive: "2027-02-21", calendarSequence: 1 };
  const revised = unfold(model.calendar(changed));
  assert.ok(revised.includes("UID:" + seed[1].id + "@collectibles.local\r\n"));
  assert.ok(revised.includes("SEQUENCE:1\r\n") && revised.includes("DTEND;VALUE=DATE:20270222\r\n"));
  const english = unfold(model.calendar(seed[1], "en"));
  for (const property of ["UID", "SEQUENCE", "DTSTAMP", "DTSTART;VALUE=DATE", "DTEND;VALUE=DATE", "SUMMARY", "LOCATION", "URL", "STATUS"]) {
    const prefix = property + ":";
    assert.equal(english.split("\r\n").find((line) => line.startsWith(prefix)), ics.split("\r\n").find((line) => line.startsWith(prefix)), property);
  }
  for (const part of ["not a booking", "registration or invitation", "Dates checked on 2026-12-31", "This file does not update automatically.", "Organiser: " + seed[1].organiser]) assert.ok(english.includes(part));
  assert.equal(model.calendar(seed[1], "pt"), raw);
  assert.equal(model.calendar(seed[1], "en"), model.calendar(clone(seed[1]), "en"));
});

test("calendar validates sequence and folds UTF-8/escaping without injection", () => {
  for (const sequence of [-1, 0.1, "1", 2147483648, NaN]) assert.throws(() => model.calendar({ ...clone(seed[0]), calendarSequence: sequence }));
  const e = { ...clone(seed[0]), title: "Feira de coleção; cartas, \\ álbuns 🃏 ".repeat(4).trim() };
  const raw = model.calendar(e), ics = unfold(raw);
  assert.ok(raw.endsWith("\r\n"));
  assert.ok(!raw.replace(/\r\n/g, "").includes("\n"));
  assert.ok(raw.split("\r\n").every((line) => Buffer.byteLength(line, "utf8") <= 75));
  assert.ok(ics.includes("coleção\\; cartas\\, \\\\ álbuns 🃏"));
  const englishRaw = model.calendar(e, "en");
  assert.ok(englishRaw.split("\r\n").every((line) => Buffer.byteLength(line, "utf8") <= 75));
  assert.ok(unfold(englishRaw).includes("coleção\\; cartas\\, \\\\ álbuns 🃏"));
  assert.throws(() => model.calendar({ ...clone(seed[0]), title: "Event\r\nATTENDEE:attack" }));
  assert.throws(() => model.calendar(pending[0]));
});

console.log(passed + " community model groups passed.");
