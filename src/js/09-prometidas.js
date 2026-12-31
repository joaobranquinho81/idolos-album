// ---- Spares promised to somebody ----
// Kept apart from the album, in its own entry of the phone's storage: [{ who, code, n }]. The names never leave the phone:
// not in the shared link, not in a list or QR code; only inside a complete backup, which says so.
const PROMISES_KEY = promisesKey(COL);
let PROMISES = [];
const promiseOk = (p, known) => !!p && typeof p.who === "string" && !!p.who.trim() && p.who.length <= 30 && known.has(p.code) && Number.isInteger(p.n) && p.n > 0 && p.n <= 999;
function loadPromises() { const l = VIEW ? [] : readJson(PROMISES_KEY, []); PROMISES = (Array.isArray(l) ? l : []).filter((p) => promiseOk(p, ORDER)); }
function savePromises(list) {
  const next = list.filter((p) => p.n > 0);
  if (!tryWrite(PROMISES_KEY, next)) { say("Não ficou guardado. Tenta outra vez."); return false; }
  PROMISES = next; return true;
}
const promisedOf = (c, except) => PROMISES.reduce((n, p) => n + (p.code === c && p.who !== except ? p.n : 0), 0);
const promisedTo = (c, except) => PROMISES.filter((p) => p.code === c && p.who !== except).map((p) => p.who).join(", ");
const freeSpares = (c) => Math.max(0, held(c) - 1 - promisedOf(c));
// Taking one card off would leave a promise without a card.
const isPromised = (c) => promisedOf(c) > 0 && promisedOf(c) > held(c) - 2;
const promisedText = (c) => W("A ") + c + W(" está prometida a ") + promisedTo(c) + W(". Tira primeiro a promessa, em Trocar.");
// After quantities went down some other way (a restored copy): keep only what there are spares for.
function trimPromises() {
  const left = {};
  savePromises(PROMISES.map((p) => { const free = left[p.code] ?? Math.max(0, held(p.code) - 1), n = Math.min(p.n, free); left[p.code] = free - n; return { ...p, n }; }));
}
// Takes `counts` off what was promised to somebody: the cards were handed over, or the promise ended.
function endPromise(who, counts) {
  const left = { ...counts };
  return savePromises(PROMISES.map((p) => { if (p.who !== who || !left[p.code]) return p; const n = Math.min(p.n, left[p.code]); left[p.code] -= n; return { ...p, n: p.n - n }; }));
}
function renderPromises() {
  const people = [...new Set(PROMISES.map((p) => p.who))];
  $("promised").querySelector("summary").textContent = W("Prometidas") + (PROMISES.length ? " (" + PROMISES.reduce((n, p) => n + p.n, 0) + ")" : "");
  $("plist").innerHTML = people.map((who) => '<li><b>' + esc(who) + '</b><div class="chips">' +
    PROMISES.filter((p) => p.who === who).sort((a, b) => byOrder(a.code, b.code)).map((p) => '<button type="button" class="chip" data-code="' + esc(p.code) + '" data-who="' + esc(who) + '" aria-label="' + esc(W("Tirar a promessa da ") + p.code + " a " + who) + '"><b>' + esc(p.code) + "</b>" + (p.n > 1 ? "×" + p.n + " · " : "") + "tirar</button>").join("") +
    '</div><div class="row"><button type="button" class="alt" data-swap="' + esc(who) + '">Trocar com ' + esc(who) + "</button></div></li>").join("");
}
$("pform").addEventListener("submit", (e) => {
  e.preventDefault();
  const r = readCodes($("pcodes").value, true), who = $("pwho").value.trim().replace(/\s+/g, " ").slice(0, 30), want = countOf(r.codes);
  const tell = (text) => { $("pmsg").textContent = text; };
  if (r.unknown.length) return tell("Não são desta coleção: " + r.unknown.join(", ") + ".");
  if (!r.codes.length) return tell(W("Escreve os números das repetidas."));
  if (!who) return tell("Escreve o nome da pessoa.");
  const short = Object.entries(want).filter(([c, n]) => n > freeSpares(c)).map(([c]) => c);
  if (short.length) return tell(W("Sem repetidas livres: ") + short.join(", ") + ".");
  const next = PROMISES.map((p) => { const n = p.who === who ? want[p.code] || 0 : 0; if (n) delete want[p.code]; return { ...p, n: p.n + n }; });
  if (!savePromises([...next, ...Object.entries(want).map(([code, n]) => ({ who, code, n }))])) return;
  $("pcodes").value = ""; tell(""); render();
});
$("plist").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.swap) {                                     // opens the swap with their cards already in "Dou"
    state.para = b.dataset.swap;
    setDeal("give", PROMISES.filter((p) => p.who === state.para).flatMap((p) => Array(p.n).fill(p.code)));
    $("dget").scrollIntoView({ block: "center" });
  } else { endPromise(b.dataset.who, { [b.dataset.code]: Infinity }); render(); }
});
