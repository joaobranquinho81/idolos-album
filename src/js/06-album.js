// ---- What you hold: worked out from every saved add, removal and swap of this collection ----
const MOVES_KEY = movesKey(COL);
let OWNED = {};           // code -> quantity, from the saved moves
let MOVES = null;         // the saved moves; null until they are read
let TAP = {};             // taps in the album not yet saved (saved a moment after the last tap)
let newest = new Set();   // codes of the last addition
let canSave = false;
const held = (c) => (OWNED[c] || 0) + (TAP[c] || 0);

// Quantities as saved: only whole numbers above zero count; anything else in a damaged entry counts as nothing (never text).
function qty(o) {
  const out = {};
  if (o && typeof o === "object") for (const [c, x] of Object.entries(o)) {
    const n = typeof x === "string" && /^\d{1,4}$/.test(x) ? Number(x) : x;
    if (Number.isInteger(n) && n > 0 && n <= 9999) out[c] = n;
  }
  return out;
}
// Adds minus removals of the moves that were not undone. `known` tells which codes exist in the collection.
function tally(moves, known = ORDER) {
  const owned = {};
  for (const m of moves) {
    if (!m || m.undone) continue;
    for (const [c, n] of Object.entries(qty(m.add))) if (known.has(c)) owned[c] = (owned[c] || 0) + n;
    for (const [c, n] of Object.entries(qty(m.remove))) if (known.has(c)) owned[c] = (owned[c] || 0) - n;
  }
  return owned;
}
const positive = (counts) => Object.fromEntries(Object.entries(counts).filter(([, n]) => n > 0));
// What must be added and taken off to go from one set of quantities to another.
function difference(from, to) {
  const add = {}, remove = {};
  for (const c of new Set([...Object.keys(from), ...Object.keys(to)])) {
    const d = (to[c] || 0) - (from[c] || 0);
    if (d > 0) add[c] = d; else if (d < 0) remove[c] = -d;
  }
  return { add, remove };
}
function applyMoves() {
  OWNED = positive(tally(MOVES));
  const last = MOVES.filter((m) => !m.undone && Object.keys(m.add || {}).length).sort((a, b) => String(a.at).localeCompare(String(b.at))).pop();
  newest = new Set(last ? Object.keys(last.add) : []);
}

// ---- Saving: every add and swap is kept as its own entry, so nothing overwrites anything ----
// Saved moves are only changed in memory after they are written. Before writing, the list stored by any other open
// tab is merged in by id (nothing is ever dropped; "undone" wins), so two tabs cannot erase each other's cards.
const DAMAGED = "Os dados guardados neste telemóvel estão danificados. Nada foi apagado e a página não vai gravar por cima. Pede ajuda antes de continuar.";
function readStoredMoves() {
  const text = localStorage.getItem(MOVES_KEY);          // throws when the browser blocks the storage
  let raw;
  try { raw = JSON.parse(text || "[]"); } catch (e) { raw = undefined; }
  if (!Array.isArray(raw)) { const d = new Error("damaged saved list"); d.damaged = true; throw d; }
  return raw.filter((m) => m && typeof m === "object");
}
let damaged = false;
function showDamaged() { damaged = true; canSave = false; say(DAMAGED); $("updated").textContent = "dados danificados"; }
// A save that failed is tried again by the page itself, and the header says "por guardar" until it works.
let unsaved = false, retryTimer = null, retryWait = 3000;
// Optional views also need the final status after an asynchronous retry resumes.
// This notification never moves or delays the synchronous movement write.
function notifySaveState() {
  if (typeof document !== "undefined" && typeof document.dispatchEvent === "function" && typeof Event === "function") {
    document.dispatchEvent(new Event("collectibles-save-state-change"));
  }
}
function markUnsaved() {
  unsaved = true; $("updated").textContent = "por guardar";
  say("Não ficou guardado. A página vai tentar outra vez sozinha.");
  clearTimeout(retryTimer); retryTimer = setTimeout(flushTaps, retryWait); retryWait = Math.min(retryWait * 2, 30000);
  notifySaveState();
}
function markSaved() { if (!unsaved) return; unsaved = false; retryWait = 3000; clearTimeout(retryTimer); $("updated").textContent = "guardado neste telemóvel"; notifySaveState(); }
function mergeMoves(a, b) {
  const keyed = (list) => { const seen = new Map(); return list.map((m) => { const k = m.id ? "i" + m.id : "t" + JSON.stringify(m); const n = (seen.get(k) || 0) + 1; seen.set(k, n); return [k + "#" + n, m]; }); };
  const out = new Map();
  for (const [k, m] of [...keyed(a), ...keyed(b)]) { const old = out.get(k); out.set(k, old ? { ...old, ...m, undone: !!(old.undone || m.undone) } : m); }
  return [...out.values()].sort((x, y) => String(x.at).localeCompare(String(y.at)));
}
function writeMoves(list) {
  const merged = mergeMoves(readStoredMoves(), list);
  localStorage.setItem(MOVES_KEY, JSON.stringify(merged));
  schedulePush();
  return merged;
}
const newId = () => "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function baseMoves() {
  const base = mergeMoves(readStoredMoves(), MOVES || []);
  const add = {};
  for (const [c, n] of Object.entries(tally(base))) if (n < 0) add[c] = -n;
  if (Object.keys(add).length) base.push({ type: "fix", add, remove: {}, note: "acerto automático", id: newId(), at: new Date().toISOString(), undone: false });
  return base;
}
addEventListener("storage", (e) => {
  if (e.key === promisesKey(COL)) { loadPromises(); render(); return; }
  if (VIEW || e.key !== MOVES_KEY) return;
  try {
    const stored = readStoredMoves();
    const ids = new Set(stored.map((m) => m.id));
    const dropped = (MOVES || []).some((m) => m.id && !ids.has(m.id));
    MOVES = mergeMoves(stored, MOVES || []);
    if (dropped) localStorage.setItem(MOVES_KEY, JSON.stringify(MOVES));
    applyMoves();
    for (const c of Object.keys(TAP)) if (TAP[c] < 0 && (OWNED[c] || 0) + TAP[c] < 0) { TAP[c] = -(OWNED[c] || 0); if (!TAP[c]) delete TAP[c]; }
    render();
  } catch (x) { if (x && x.damaged) showDamaged(); }
});
async function saveMove(m) {
  const id = newId(), base = baseMoves(), have = tally(base);
  if (m.remove) {                                          // never take off more than there is
    const remove = {};
    for (const [c, n] of Object.entries(qty(m.remove))) { const k = Math.min(n, Math.max(0, have[c] || 0)); if (k > 0) remove[c] = k; }
    m = { ...m, remove };
  }
  MOVES = writeMoves([...base, { ...m, id, at: new Date().toISOString(), undone: false }]);
  applyMoves(); render();
  return id;
}
async function undoMove(id) {
  if (!(await settleTaps())) { say("Não foi possível desfazer. Tenta outra vez."); return; }
  const m = MOVES.find((x) => x.id === id);
  if (!m || m.undone) return;
  if (!loadPromises()) { say(promiseReadProblem); return; }
  const after = tally(MOVES.filter((x) => x.id !== id)), added = Object.keys(qty(m.add));
  const short = added.filter((c) => (after[c] || 0) < 0), promised = added.filter((c) => promisedOf(c) > Math.max(0, (after[c] || 0) - 1));
  if (short.length) { say("Não é possível desfazer: entretanto já trocaste " + short.join(", ") + "."); return; }
  if (promised.length) { say(W("Não é possível desfazer: prometeste ") + promised.join(", ") + ". Tira primeiro a promessa, em Trocar."); return; }
  try { MOVES = writeMoves(baseMoves().map((x) => x.id === id ? { ...x, undone: true } : x)); }
  catch (e) { say("Não foi possível desfazer. Tenta outra vez."); return; }
  applyMoves(); render(); say("Desfeito.");
}

// ---- Taps are saved together, a moment after the last one, and at once when the page is left ----
let flushTimer = null, waitingSince = 0;
function scheduleFlush() {
  if (!waitingSince) waitingSince = Date.now();
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flushTaps, Math.max(0, Math.min(900, waitingSince + 2500 - Date.now())));
}
async function settleTaps() { if (Object.keys(TAP).length) await flushTaps(); return !Object.keys(TAP).length; }
// Everything up to the write runs without waiting for anything: a page that is closing has no time to wait.
async function flushTaps() {
  const { add, remove } = difference({}, TAP);
  if (!Object.keys(TAP).length) return;
  const sent = TAP; TAP = {}; waitingSince = 0; clearTimeout(flushTimer);
  try {
    await saveMove({ type: "taps", add, remove, note: "" });
    markSaved(); say("Guardado.");
  } catch (e) {
    for (const [c, d] of Object.entries(sent)) { TAP[c] = (TAP[c] || 0) + d; if (!TAP[c]) delete TAP[c]; }
    if (e && e.damaged) showDamaged(); else markUnsaved();
    render();
  }
}
