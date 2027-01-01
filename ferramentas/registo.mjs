// What was already seen in shops and lists, so that nothing is studied, added or announced twice.
//   node ferramentas/registo.mjs <observations.json>            shows what is new
//   node ferramentas/registo.mjs <observations.json> --gravar   also saves it
// An observation: { source_system, source_record_id, title }. The ledger keeps only its key and a fingerprint of the text.
// A person decides each row (approved with the id of a collection, held, or out_of_scope); this file never does.
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { fileURLToPath, pathToFileURL } from "node:url";

const copy = (x) => JSON.parse(JSON.stringify(x));
const words = (x) => String(x ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
export const fingerprint = (o) => createHash("sha256").update(words(o.title).toLowerCase()).digest("hex").slice(0, 12);
export function keyOf(o) {
  const system = words(o?.source_system), record = words(o?.source_record_id);
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(system) || !record || record.length > 200 || !words(o.title)) throw new TypeError("Each observation needs a source, a record and a title.");
  return system + ":" + record;
}
// Rows are only added. A page that vanished, or a source that failed, takes nothing away.
export function intake(ledger, observations, today) {
  if (!Array.isArray(observations)) throw new TypeError("The observations must be a list; nothing was changed.");
  const now = new Map(), conflicts = new Set(), next = copy(ledger), added = [], changed = [];
  for (const o of observations) {
    const key = keyOf(o), seen = fingerprint(o);
    if (now.has(key) && now.get(key) !== seen) conflicts.add(key); else now.set(key, seen);
  }
  for (const [key, seen] of [...now].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (conflicts.has(key)) continue;
    const row = next.rows[key];
    if (!row) { next.rows[key] = { decision: "pending", why: "new", seen, on: today }; added.push(key); }
    else if (row.seen !== seen) { next.rows[key] = { ...row, seen, on: today, look: true }; changed.push(key); }   // same identity, to be looked at again
  }
  return { ledger: next, added, changed, conflicts: [...conflicts].sort() };
}
// The steps worth a notice. Each is announced once for a collection, whatever else is edited later.
const steps = (e) => [e.release.status === "announced" && "announced", e.release.status === "released" && "released", e.checklist.status === "ready" && e.catalogue && "ready"].filter(Boolean);
export function notices(ledger, entries, today) {
  const next = copy(ledger), fresh = entries.flatMap((e) => steps(e).map((step) => e.id + "|" + step)).filter((key) => !Object.hasOwn(next.notices, key)).sort();
  for (const key of fresh) next.notices[key] = today;
  return { ledger: next, fresh };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), file = path.join(root, "ferramentas/registo.json"), read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
  const [input, flag] = process.argv.slice(2), today = new Date().toISOString().slice(0, 10);
  const entries = ["biblioteca", "diretorio"].flatMap((n) => read(path.join(root, "src/dados/" + n + ".json")).entries);
  const a = intake(read(file), input ? read(input) : [], today), b = notices(a.ledger, entries, today);
  console.log(JSON.stringify({ linhas: Object.keys(b.ledger.rows).length, novas: a.added, alteradas: a.changed, contraditorias: a.conflicts, avisos: b.fresh }, null, 1));
  if (flag === "--gravar") fs.writeFileSync(file, JSON.stringify(b.ledger).replace(/("rows":\{|"notices":\{|\},|"reasons":\{)/g, "$1\n") + "\n");
}
