"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
// Source is a browser script inside a type:module package. Run that same script
// with its optional CommonJS export in this realm, without a DOM or storage.
const exported = { exports: {} };
const filename = path.join(__dirname, "../../src/js/25-concluir-modelo.js");
vm.runInThisContext("(function(module) {\n" + fs.readFileSync(filename, "utf8") + "\n})", { filename })(exported);
const { build, missingList } = exported.exports;

let passed = 0;
function check(name, run) { run(); passed++; console.log("PASS " + name); }
const group = (id, codes, optional) => ({ id, name: id, codes, ...(optional === undefined ? {} : { optional }) });
function deepFreeze(value) {
  if (value && typeof value === "object") { Object.values(value).forEach(deepFreeze); Object.freeze(value); }
  return value;
}

check("Exact codes, ordered missing list and duplicates use the existing checklist", () => {
  const plan = build({ sections: [group("base", ["00", "POR 15", "AU-1", "01"])], quantities: { "00": 1, "POR 15": 3, "AU-1": 0, "01": 2 } });
  assert.deepEqual([plan.total, plan.ownedUnique, plan.percent, plan.complete], [4, 3, 75, false]);
  assert.deepEqual(plan.missingCodes, ["AU-1"]);
  assert.deepEqual(plan.available, [{ code: "POR 15", quantity: 2 }, { code: "01", quantity: 1 }]);
  assert.equal(plan.availableCopies, 3);
  assert.equal(plan.promisedCopies, 0);
});

check("Promises consume only existing duplicates, including over-promises", () => {
  const plan = build({ sections: [group("cards", ["A", "B", "C", "D"])],
    quantities: { A: 3, B: 2, C: 1, D: 0 }, promised: { A: 1, B: 9, C: 4, D: 2 } });
  assert.deepEqual(plan.available, [{ code: "A", quantity: 1 }]);
  assert.equal(plan.availableCopies, 1);
  assert.equal(plan.promisedCopies, 2);
  assert.deepEqual(plan.missingCodes, ["D"]);
});

check("979 of 980 is never reported as complete or 100 percent", () => {
  const codes = Array.from({ length: 980 }, (_, i) => String(i));
  const quantities = Object.fromEntries(codes.slice(0, 979).map((code) => [code, 1]));
  const plan = build({ sections: [group("all", codes)], quantities });
  assert.deepEqual([plan.ownedUnique, plan.percent, plan.complete], [979, 99, false]);
  assert.deepEqual(plan.missingCodes, ["979"]);
});

check("Optional scope is explicit and never inferred from a section name", () => {
  const input = { sections: [group("Autographs", ["AU-1"]), group("Extras", ["X1", "X2"], true), group("base", ["00"], false)],
    quantities: { "AU-1": 1, X1: 2, "00": 1 }, promised: { X1: 1 } };
  const all = build(input), base = build(input, { includeOptional: false });
  assert.deepEqual([all.total, all.optionalTotal, all.ownedUnique, all.promisedCopies], [4, 2, 3, 1]);
  assert.deepEqual(all.missingCodes, ["X2"]);
  assert.deepEqual([base.total, base.optionalTotal, base.ownedUnique, base.promisedCopies, base.percent, base.complete], [2, 0, 2, 0, 100, true]);
  assert.deepEqual(base.sections.map((section) => section.id), ["Autographs", "base"]);
  assert.deepEqual(base.available, []);
});

check("Completed and empty scopes have unambiguous results", () => {
  const complete = build({ sections: [group("all", ["1", "2"])], quantities: { "1": 1, "2": 9999 } });
  assert.deepEqual([complete.complete, complete.percent, complete.availableCopies], [true, 100, 9998]);
  assert.deepEqual(complete.nearest, []);
  for (const input of [{ sections: [] }, { sections: [group("empty", [])] }]) {
    const empty = build(input);
    assert.deepEqual([empty.total, empty.ownedUnique, empty.percent, empty.complete], [0, 0, 0, false]);
    assert.deepEqual(empty.nearest, []);
  }
  const excluded = build({ sections: [group("optional", ["A"], true)] }, { includeOptional: false });
  assert.deepEqual([excluded.total, excluded.complete, excluded.optionalTotal], [0, false, 0]);
});

check("Nearest incomplete sections sort by missing count with source-order ties", () => {
  const input = { sections: [group("first", ["A", "B", "C"]), group("second", ["D", "E"]),
    group("third", ["F"]), group("complete", ["G"]), group("empty", [])], quantities: { A: 1, D: 1, G: 1 } };
  const plan = build(input);
  assert.deepEqual(plan.nearest.map((section) => section.id), ["second", "third", "first"]);
  assert.deepEqual(plan.nearest.map((section) => section.missingCodes.length), [1, 1, 2]);
  assert.deepEqual(plan.sections.map((section) => section.id), ["first", "second", "third", "complete", "empty"]);
  assert.deepEqual(build(input), plan);
});

check("Unknown quantity and promise keys cannot create or affect cards", () => {
  const quantities = Object.create(null), promised = Object.create(null);
  quantities["00"] = 1; quantities.unknown = -99; promised.unknown = "not a quantity";
  Object.defineProperty(quantities, "ignoredGetter", { enumerable: true, get() { throw new Error("must not read unknown keys"); } });
  const plan = build({ sections: [group("all", ["00"])], quantities, promised });
  assert.deepEqual([plan.total, plan.ownedUnique, plan.availableCopies, plan.promisedCopies], [1, 1, 0, 0]);
});

check("Malformed or duplicated sections and exact codes are rejected", () => {
  const invalid = [null, {}, { sections: {} }, { sections: [null] },
    { sections: [group("same", ["A"]), group("same", ["B"])] },
    { sections: [group("a", ["A", "A"])] },
    { sections: [group("a", ["A"]), group("b", ["A"])] },
    { sections: [group("a", [""])] }, { sections: [group("a", [" A"])] },
    { sections: [group("a", [1])] }, { sections: [group("a", ["A\nB"])] },
    { sections: [{ id: "a", name: "", codes: ["A"] }] },
    { sections: [group("a", ["A"], "true")] }];
  for (const input of invalid) assert.throws(() => build(input), TypeError);
  assert.doesNotThrow(() => build({ sections: [group("a", ["A", "a", "00", "0"])] }));
});

check("Known quantities and promises must be integers 0 to 9999", () => {
  const invalid = [-1, 0.5, 10000, NaN, Infinity, "1", null, undefined, true];
  for (const value of invalid) {
    assert.throws(() => build({ sections: [group("a", ["A"])], quantities: { A: value } }), TypeError);
    assert.throws(() => build({ sections: [group("a", ["A"])], promised: { A: value } }), TypeError);
  }
  for (const map of [[], null, new Map(), new Date()]) assert.throws(() => build({ sections: [], quantities: map }), TypeError);
  assert.throws(() => build({ sections: [group("optional", ["A"], true)], quantities: { A: -1 } }, { includeOptional: false }), TypeError);
  const getter = {}; Object.defineProperty(getter, "A", { get() { throw new Error("getter was invoked"); } });
  assert.throws(() => build({ sections: [group("a", ["A"])], quantities: getter }), TypeError);
});

check("Input snapshots remain unchanged and result arrays are read-only", () => {
  const input = deepFreeze({ sections: [group("a", ["00", "POR 15"]), group("b", ["AU-1"], true)],
    quantities: { "00": 3, "POR 15": 1 }, promised: { "00": 1 } });
  const before = JSON.stringify(input), options = Object.freeze({ includeOptional: true });
  const plan = build(input, options);
  assert.equal(JSON.stringify(input), before);
  assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.sections) && Object.isFrozen(plan.available));
  assert.throws(() => { plan.available[0].quantity = 9; }, TypeError);
  assert.throws(() => plan.missingCodes.push("new"), TypeError);
  assert.throws(() => plan.sections[0].missingCodes.push("new"), TypeError);
  assert.equal(JSON.stringify(input), before);
});

check("Options reject ambiguous truthy values", () => {
  const input = { sections: [] };
  for (const options of [null, [], { includeOptional: 0 }, { includeOptional: "false" }, { includeOptional: undefined }]) {
    assert.throws(() => build(input, options), TypeError);
  }
});

check("Copied missing lists put counts inside standard headers rather than card data", () => {
  const codes = Array.from({ length: 10 }, (_, i) => String(i + 1));
  const quantities = Object.fromEntries(codes.filter((code) => code !== "5" && code !== "9").map((code) => [code, 1]));
  const plan = build({ sections: [group("base", codes)], quantities });
  const options = { title: "My album", marker: "EXAMPLE-LISTA", language: "en", formatCodes: (values) => values.join(", ") };
  assert.equal(missingList(plan, options), "My album\nMissing (2 of 10): 5, 9\nEXAMPLE-LISTA");
  assert.equal(missingList(plan, { ...options, language: "pt" }), "My album\nFaltam (2 de 10): 5, 9\nEXAMPLE-LISTA");
  assert.equal(missingList(plan, options).split("\n").length, 3);
});

check("Missing-list formatting preserves exact codes, scope and catalogue marker", () => {
  const plan = build({ sections: [group("base", ["00", "POR 15", "AU-1"]), group("extras", ["X1"], true)], quantities: { "00": 1 } }, { includeOptional: false });
  let seen;
  const message = missingList(plan, { title: "Example exact codes", marker: "CATEXAMPLE01R7-LISTA", language: "en",
    formatCodes(values) { seen = values; return values.map((code) => JSON.stringify(code)).join("; "); } });
  assert.equal(message, 'Example exact codes\nMissing (base only, 2 of 3): "POR 15"; "AU-1"\nCATEXAMPLE01R7-LISTA');
  assert.deepEqual(seen, ["POR 15", "AU-1"]);
  assert.notEqual(seen, plan.missingCodes);
  assert.ok(Object.isFrozen(seen));
  assert.deepEqual(plan.missingCodes, ["POR 15", "AU-1"]);
});

check("Complete and empty plans produce explicit localized empty missing lists", () => {
  const complete = build({ sections: [group("all", ["00"])], quantities: { "00": 1 } });
  const options = { title: "My album", marker: "EXAMPLE-LISTA", language: "en", formatCodes: (values) => values.join(", ") };
  assert.equal(missingList(complete, options), "My album\nMissing (0 of 1): none\nEXAMPLE-LISTA");
  assert.equal(missingList(complete, { ...options, language: "pt" }), "My album\nFaltam (0 de 1): nenhuma\nEXAMPLE-LISTA");
  assert.equal(missingList(build({ sections: [] }), options), "My album\nMissing (0 of 0): none\nEXAMPLE-LISTA");
});

check("Missing-list generation fails closed for malformed plans and transport arguments", () => {
  const plan = build({ sections: [group("all", ["A"])] });
  const options = { title: "Album", marker: "EXAMPLE-LISTA", language: "en", formatCodes: (values) => values.join(", ") };
  for (const invalid of [null, {}, { ...plan, total: 0 }, { ...plan, missingCodes: ["A", "A"], total: 2 },
    { ...plan, missingCodes: ["A\nB"] }, { ...plan, ownedUnique: -1 }]) assert.throws(() => missingList(invalid, options), TypeError);
  for (const invalid of [null, {}, { ...options, title: "Album\nMissing: 2" }, { ...options, marker: "EXAMPLE-TROCA" },
    { ...options, marker: "" }, { ...options, language: "fr" }, { ...options, formatCodes: null },
    { ...options, formatCodes: () => "" }, { ...options, formatCodes: () => "A\nB" },
    { ...options, formatCodes: () => 1 }]) assert.throws(() => missingList(plan, invalid), TypeError);
  assert.throws(() => missingList(plan, { ...options, formatCodes: (values) => { values.push("B"); return values.join(", "); } }), TypeError);
  assert.deepEqual(plan.missingCodes, ["A"]);
});

console.log(passed + " finish-plan model groups passed.");
