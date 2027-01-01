// When is the main collection of an album ready to use? The same rule for every collection, old or newly found.
//   1. publisher       the publisher's own list
//   2. two_lists       lists of two different sites with exactly the same codes
//   3. list_and_total  one list with as many codes as the publisher says the collection has
// A gap between the numbers stops all three: a missing code is reported, never filled in.
// Extras (updates, limited editions, other markets) are looked at one by one and never hold the main collection.
//   node ferramentas/listas.mjs <file.json>     file: { id: { main: [{ prefix, from, to, letters }], total, parts, lists: [{ source, official, cards: [[code, name, section]] }] } }
import fs from "node:fs"; import { pathToFileURL } from "node:url";

// "U 01", "U-1" and "U1" are the same printed code written by different people.
export const same = (code) => String(code).normalize("NFC").toUpperCase().replace(/[\s#.\-–]/g, "").replace(/(^|[^0-9])0+(?=[0-9])/g, "$1");
const plain = (name) => String(name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ø/g, "o").replace(/ł/g, "l").replace(/ı/g, "i").replace(/[^a-z0-9]+/g, " ").trim();
// The same person written in full or only by surname, with or without a remark between brackets.
export function sameName(a, b) {
  const [x, y] = [a, b].map((n) => plain(String(n ?? "").replace(/\([^)]*\)/g, " ")).split(" ").filter((w) => w.length > 1));
  if (!x.length || !y.length) return false;
  const [few, many] = x.length <= y.length ? [x, y] : [y, x]; return few.every((w) => many.includes(w));
}
// Which numbers a code carries: 12, U12, 12B, or both halves of a double sticker (678a-746a).
const numbers = (key, { prefix = "", letters = false }) => {
  const m = /^([A-Z]*)(\d+)([A-Z]?)(?:(\d+)[A-Z])?$/.exec(key);
  return m && m[1] === prefix.toUpperCase() && (letters || !m[3]) ? [+m[2], ...(m[4] ? [+m[4]] : [])] : [];
};
const inMain = (key, main) => main.some((part) => { const n = numbers(key, part); return n.length > 0 && n.every((x) => x >= (part.from ?? 1) && x <= (part.to ?? Infinity)); });
const gaps = (keys, main) => main.flatMap((part) => {
  const from = part.from ?? 1, seen = new Set(keys.filter((k) => inMain(k, [part])).flatMap((k) => numbers(k, part))), last = part.to ?? [...seen].reduce((a, b) => Math.max(a, b), 0);
  return Array.from({ length: Math.max(0, last - from + 1) }, (_, i) => from + i).filter((n) => !seen.has(n)).map((n) => (part.prefix ?? "") + n);
});
export function assess({ main, total = null, parts = {}, lists }) {
  if (!Array.isArray(main) || !main.length || !Array.isArray(lists)) throw new TypeError("Say which codes are the main collection, and give the lists.");
  const read = lists.map((l) => {
    const cards = new Map(); for (const [code, name, section] of l.cards) if (!cards.has(same(code))) cards.set(same(code), { code: String(code), name: name ?? "", section: section ?? "" });
    const keys = [...cards.keys()].filter((k) => inMain(k, main));
    return { ...l, cards, keys, missing: gaps(keys, main), sign: [...keys].sort().join("|") };
  });
  const whole = read.filter((l) => l.keys.length && !l.missing.length);
  const own = whole.find((l) => l.official), pair = whole.find((l) => whole.some((o) => o.source !== l.source && o.sign === l.sign)), exact = whole.find((l) => total !== null && l.keys.length === total);
  const chosen = own || pair || exact || null, evidence = own ? "publisher" : pair ? "two_lists" : exact ? "list_and_total" : null;
  const best = chosen || read.toSorted((a, b) => b.keys.length - a.keys.length)[0], pick = (l, k) => ({ key: k, ...l.cards.get(k) });
  const extras = [], held = new Map();
  for (const k of new Set(read.flatMap((l) => [...l.cards.keys()]))) {
    if (inMain(k, main)) continue;
    const seen = read.filter((l) => l.cards.has(k)), sure = seen.find((l) => l.official || seen.some((o) => o.source !== l.source && sameName(o.cards.get(k).name, l.cards.get(k).name)));
    if (sure) extras.push(pick(sure, k));
    else { const g = /^(?:XXL|AUT|PLE|LE|[A-Z]*)/.exec(k)[0] || "#"; held.set(g, [...(held.get(g) || []), seen[0].cards.get(k).code]); }
  }
  for (const [group, codes] of held) if (codes.length === parts[group] && read.some((l) => codes.every((c) => l.cards.has(same(c))))) {
    const l = read.find((o) => codes.every((c) => o.cards.has(same(c)))); extras.push(...codes.map((c) => pick(l, same(c)))); held.delete(group);
  }
  return { status: chosen ? "ready" : "pending", evidence, source: best?.source ?? null, main: best ? best.keys.map((k) => pick(best, k)) : [], missing: best ? best.missing : [],
    extras, waiting: [...held].map(([group, codes]) => ({ group, total: codes.length, codes })), lists: read.map((l) => ({ source: l.source, main: l.keys.length, all: l.cards.size, missing: l.missing })) };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), out = {};
  for (const [id, x] of Object.entries(all)) {
    const r = out[id] = assess(x);
    console.error([id, r.status, r.evidence, "main " + r.main.length + "/" + (x.total ?? "?"), "extras " + r.extras.length, "waiting " + r.waiting.map((w) => w.group + ":" + w.total).join(" "), r.lists.map((l) => l.source + " " + l.main + "/" + l.all + (l.missing.length ? " missing " + l.missing.slice(0, 6) : "")).join("; ")].join(" | "));
  }
  console.log(JSON.stringify(out));
}
