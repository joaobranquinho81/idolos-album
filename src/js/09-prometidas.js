// ---- Spares promised to somebody ----
// Kept apart from the album, in its own entry of the phone's storage: [{ who, code, n }]. The names never leave the phone:
// not in the shared link, not in a list or QR code; only inside a complete backup, which says so.
const PROMISES_KEY = promisesKey(COL);
let PROMISES = [];
const PROMISE_READ_FAILED = "Não foi possível ler as cartas prometidas neste telemóvel. A disponibilidade para troca está por confirmar. As promessas guardadas não foram alteradas. Não apagues os dados atuais. Se tiveres uma cópia completa anterior válida, podes repô-la em Cópia completa; a reposição volta ao estado dessa cópia.";
let promiseReadProblem = "";
const promiseOk = (p, known) => !!p && typeof p.who === "string" && !!p.who.trim() && p.who.length <= 30 && known.has(p.code) && Number.isInteger(p.n) && p.n > 0 && p.n <= 999;
// A missing key is an empty list. Unreadable data is unknown, never an empty list
// that would make reserved copies appear available. This fresh read has no effects.
function readPromiseSnapshot() {
  try {
    const raw = localStorage.getItem(PROMISES_KEY);
    if (raw === null) return { ok: true, promises: [] };
    const promises = JSON.parse(raw);
    if (Array.isArray(promises) && promises.every((p) => promiseOk(p, ORDER))) return { ok: true, promises };
  } catch (_) { /* keep the original bytes and report an unavailable snapshot */ }
  return { ok: false, promises: [], error: PROMISE_READ_FAILED };
}
function loadPromises() {
  const snapshot = VIEW ? { ok: true, promises: [] } : readPromiseSnapshot();
  promiseReadProblem = snapshot.ok ? "" : snapshot.error;
  if (snapshot.ok) PROMISES = snapshot.promises; // retain the last valid list on a failed read
  return snapshot.ok;
}
// The storage event may not have reached this tab yet. Read both lists again inside the shared write lock.
function refreshPromiseState() {
  MOVES = mergeMoves(readStoredMoves(), MOVES || []); applyMoves();
  // Existing swap and restore callers also use this refresh inside their writer
  // transaction. Throwing stops those callbacks before any unreadable bytes change.
  if (!loadPromises()) throw new Error(promiseReadProblem);
}
async function updatePromises(change) {
  if (VIEW || !canSave) { say("Esta página não consegue guardar."); return false; }
  if (!(await settleTaps())) { say("Há cartas por guardar. A promessa não foi alterada. Tenta outra vez."); return false; }
  const saved = await withCollectionWrite(() => {
    if (VIEW || !canSave) { say("Esta página não consegue guardar."); return false; }
    if (Object.keys(TAP).length) { say("Há novos toques por guardar. Tenta guardar a promessa outra vez."); return false; }
    refreshPromiseState();
    const list = change(PROMISES);
    if (!list) return false;
    const next = list.filter((p) => p.n > 0);
    if (!next.every((p) => promiseOk(p, ORDER))) return false;
    if (!writeAll({ [PROMISES_KEY]: JSON.stringify(next) })) return false;
    PROMISES = next; render(); return true;
  });
  if (!saved && promiseReadProblem) say(promiseReadProblem);
  return saved;
}
const promisedOf = (c, except) => PROMISES.reduce((n, p) => n + (p.code === c && p.who !== except ? p.n : 0), 0);
const promisedTo = (c, except) => PROMISES.filter((p) => p.code === c && p.who !== except).map((p) => p.who).join(", ");
const freeSpares = (c) => promiseReadProblem ? 0 : Math.max(0, held(c) - 1 - promisedOf(c));
// Taking one card off would leave a promise without a card.
const isPromised = (c) => !loadPromises() || (promisedOf(c) > 0 && promisedOf(c) > held(c) - 2);
const promisedText = (c) => promiseReadProblem || (W("A ") + c + W(" está prometida a ") + promisedTo(c) + W(". Tira primeiro a promessa, em Trocar."));
// After quantities went down some other way (a restored copy): keep only what there are spares for.
function clampedPromises(list, counts) {
  const left = {};
  return list.map((p) => { const free = left[p.code] ?? Math.max(0, (counts[p.code] || 0) - 1), n = Math.min(p.n, free); left[p.code] = free - n; return { ...p, n }; }).filter((p) => p.n > 0);
}
// Takes `counts` off what was promised to somebody: the cards were handed over, or the promise ended.
function remainingPromises(list, who, counts) {
  const left = { ...counts };
  return list.map((p) => { if (p.who !== who || !left[p.code]) return p; const n = Math.min(p.n, left[p.code]); left[p.code] -= n; return { ...p, n: p.n - n }; }).filter((p) => p.n > 0);
}
const endPromise = (who, counts) => updatePromises((list) => remainingPromises(list, who, counts));
function renderPromises() {
  if (promiseReadProblem) {
    $("promised").querySelector("summary").textContent = W("Prometidas") + L(" (por verificar)");
    $("pmsg").textContent = promiseReadProblem; $("plist").innerHTML = ""; return;
  }
  if ($("pmsg").textContent === PROMISE_READ_FAILED) $("pmsg").textContent = "";
  const people = [...new Set(PROMISES.map((p) => p.who))];
  $("promised").querySelector("summary").textContent = W("Prometidas") + (PROMISES.length ? " (" + PROMISES.reduce((n, p) => n + p.n, 0) + ")" : "");
  $("plist").innerHTML = people.map((who) => '<li><b>' + esc(who) + '</b><div class="chips">' +
    PROMISES.filter((p) => p.who === who).sort((a, b) => byOrder(a.code, b.code)).map((p) => '<button type="button" class="chip" data-code="' + esc(p.code) + '" data-who="' + esc(who) + '" aria-label="' + esc(W("Tirar a promessa da ") + p.code + " a " + who) + '"><b>' + esc(p.code) + "</b>" + (p.n > 1 ? "×" + p.n + " · " : "") + L("tirar</button>")).join("") +
    '</div><div class="row"><button type="button" class="alt" data-swap="' + esc(who) + L('">Trocar com ') + esc(who) + "</button></div></li>").join("");
}
let promiseFormBusy = false;
$("pform").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (promiseFormBusy) return;
  const submittedCodes = $("pcodes").value, submittedWho = $("pwho").value;
  const r = readCodes(submittedCodes, true), who = submittedWho.trim().replace(/\s+/g, " ").slice(0, 30), want = countOf(r.codes);
  const tell = (text) => { $("pmsg").textContent = text; };
  if (r.unknown.length) return tell(L("Não são desta coleção: ") + r.unknown.join(", ") + ".");
  if (!r.codes.length) return tell(W("Escreve os números das repetidas."));
  if (!who) return tell(L("Escreve o nome da pessoa."));
  const submit = $("pform").querySelector('[type="submit"]'), wasDisabled = submit ? submit.disabled : false;
  // Claim this intention before updatePromises can yield while settling taps or waiting for the writer lock.
  promiseFormBusy = true;
  try {
    if (submit) submit.disabled = true;
    const saved = await updatePromises((list) => {
      const short = Object.entries(want).filter(([c, n]) => n > freeSpares(c)).map(([c]) => c);
      if (short.length) { tell(W("Sem repetidas livres: ") + short.join(", ") + "."); return null; }
      const remaining = { ...want };
      const next = list.map((p) => { const n = p.who === who ? remaining[p.code] || 0 : 0; if (n) delete remaining[p.code]; return { ...p, n: p.n + n }; });
      return [...next, ...Object.entries(remaining).map(([code, n]) => ({ who, code, n }))];
    });
    if (!saved) { if (promiseReadProblem) tell(L(promiseReadProblem)); else if (collectionWriteMessage()) tell(L(collectionWriteMessage())); return; }
    // Typing the next promise while this one saves must not discard that new draft.
    if ($("pcodes").value === submittedCodes && $("pwho").value === submittedWho) $("pcodes").value = "";
    tell("");
  } finally {
    promiseFormBusy = false;
    if (submit) submit.disabled = wasDisabled;
  }
});
$("plist").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.swap) {                                     // opens the swap with their cards already in "Dou"
    loadPromises();
    state.para = b.dataset.swap;
    setDeal("give", PROMISES.filter((p) => p.who === state.para).flatMap((p) => Array(p.n).fill(p.code)));
    $("dget").scrollIntoView({ block: "center" });
  } else await endPromise(b.dataset.who, { [b.dataset.code]: Infinity });
});
