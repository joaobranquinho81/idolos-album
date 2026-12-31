// ---- One file with every collection: quantities, history, collections added by hand and promised cards ----
// The secret key of a shared link is never in the file: on another phone the link is made again.
const FULL_FORMAT = "colecoes-copia-completa", BEFORE_KEY = "colecoes-antes-da-reposicao", NOTICE_KEY = "colecoes-aviso";
const codesOf = (c) => c.id === COL.id ? ORDER : new Set(setOf(c).sections.flatMap((s) => s.codes));
const cleanCounts = (counts, known) => Object.fromEntries(Object.entries(qty(counts)).filter(([c]) => known.has(c)));
const damagedList = (key) => { const raw = localStorage.getItem(key); return !!raw && !Array.isArray(readJson(key, null)); };   // there is something, but it cannot be read
const storedList = (key) => { const l = readJson(key, []); return Array.isArray(l) ? l.filter((x) => x && typeof x === "object") : []; };
function makeFullCopy() {
  const parts = collections().map((c) => {
    const known = codesOf(c), moves = storedList(movesKey(c)).map((m) => ({ ...m, ...(m.add && { add: cleanCounts(m.add, known) }), ...(m.remove && { remove: cleanCounts(m.remove, known) }), id: typeof m.id === "string" ? m.id : newId(), at: String(m.at || "") }));
    return { id: c.id, title: c.title, total: c.total, word: c.word, cards: sumOf(positive(tally(moves, known))), moves, promises: storedList(promisesKey(c)).filter((p) => promiseOk(p, known)) };
  });
  return { format: FULL_FORMAT, version: 1, at: new Date().toISOString(), collections: parts.filter((p) => p.moves.length || ownOk(p)) };
}
// Reads a file without changing anything. Whatever is not exactly right refuses the whole file.
function readFullCopy(text) {
  let file; try { file = JSON.parse(text); } catch (e) { file = null; }
  const broken = { refuse: "Este ficheiro está estragado ou incompleto. Nada foi mudado." };
  if (!file || file.format !== FULL_FORMAT) return /"format"\s*:\s*"colecoes-copia-completa"/.test(text) ? broken : { refuse: "Este ficheiro não é uma cópia completa das coleções. Nada foi mudado." };
  if (file.version !== 1) return { refuse: "Esta cópia foi feita por uma versão mais recente da app. Atualiza a página e tenta outra vez." };
  if (!Array.isArray(file.collections) || !file.collections.length || new Set(file.collections.map((p) => p?.id)).size !== file.collections.length) return broken;
  const parts = [], count = (o, known) => o == null || (typeof o === "object" && !Array.isArray(o) && Object.keys(qty(o)).length === Object.keys(o).length && Object.keys(o).every((c) => known.has(c)));
  for (const p of file.collections) {
    const built = BUILT_IN.find((c) => c.id === p?.id);
    if (!p || !(built || ownOk(p)) || !Array.isArray(p.moves) || !Array.isArray(p.promises)) return broken;
    // The same collection may already be on this phone, added by hand: same name and size.
    const mark = built ? "" : ownCollection(p).mark, c = built || collections().find((x) => x.own && x.id === p.id) || collections().find((x) => x.own && x.mark === mark) || ownCollection(p);
    const size = built ? c : ownCollection({ ...c, total: Math.max(c.total, p.total) }), known = codesOf(built ? c : { ...size, id: "" });
    if (!p.moves.every((m) => m && typeof m === "object" && typeof m.id === "string" && typeof m.at === "string" && count(m.add, known) && count(m.remove, known))) return broken;
    const target = positive(tally(p.moves, known));
    if (sumOf(target) !== p.cards || !p.promises.every((x) => promiseOk(x, known))) return broken;
    parts.push({ c: size, known, target, moves: p.moves, promises: p.promises, isNew: !built && !ownList().some((x) => x.id === c.id) });
  }
  return { at: file.at, parts };
}
// All or nothing: if one entry does not fit, the ones already written go back to what they were.
function writeAll(entries) {
  const before = Object.keys(entries).map((k) => [k, localStorage.getItem(k)]);
  const put = ([k, v]) => { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); };
  try { Object.entries(entries).forEach(put); return true; }
  catch (e) { for (const [k] of before) localStorage.removeItem(k); before.forEach(put); return false; }
}
// Histories are joined, never replaced, and one more entry brings the quantities to exactly `target`.
function movesToReach(c, known, target, extra) {
  const moves = mergeMoves(storedList(movesKey(c)), extra), d = difference(tally(moves, known), target);
  if (Object.keys(d.add).length || Object.keys(d.remove).length) moves.push({ type: "restore", ...d, note: "cópia completa", id: newId(), at: new Date().toISOString(), undone: false });
  return JSON.stringify(moves);
}
const ownEntry = ({ id, title, total, word }) => ({ id, title, total, word });
function restoreFull(copy) {
  const entries = {}, before = { at: new Date().toISOString(), own: ownList(), parts: [] }, own = new Map(ownList().map((o) => [o.id, o]));
  for (const p of copy.parts) {
    before.parts.push({ id: p.c.id, owned: positive(tally(storedList(movesKey(p.c)), p.known)), promises: storedList(promisesKey(p.c)) });
    entries[movesKey(p.c)] = movesToReach(p.c, p.known, p.target, p.moves);
    entries[promisesKey(p.c)] = p.promises.length ? JSON.stringify(p.promises) : null;
    if (p.c.own) own.set(p.c.id, ownEntry(p.c));
  }
  if (own.size) entries[OWN_KEY] = JSON.stringify([...own.values()]);
  entries[BEFORE_KEY] = JSON.stringify(before);
  return writeAll(entries);
}
function undoFull() {
  const before = readJson(BEFORE_KEY, null), entries = { [BEFORE_KEY]: null };
  if (!before) return false;
  for (const p of before.parts) {
    const c = collections().find((x) => x.id === p.id); if (!c) continue;
    entries[movesKey(c)] = movesToReach(c, codesOf(c), p.owned, []);
    entries[promisesKey(c)] = p.promises.length ? JSON.stringify(p.promises) : null;
    // a collection that only came with the copy leaves the list again; its history stays saved
  }
  const came = before.parts.filter((p) => !Object.keys(p.owned).length && !before.own.some((o) => o.id === p.id)).map((p) => p.id);
  entries[OWN_KEY] = JSON.stringify(ownList().filter((o) => !came.includes(o.id)));
  return writeAll(entries);
}

const NO_ROOM = "Não há espaço neste telemóvel para repor a cópia. Nada foi mudado.";
let fullCopy = null;
$("fullsave").addEventListener("click", async () => {
  await settleTaps();
  if (collections().some((c) => damagedList(movesKey(c)))) { say(DAMAGED); return; }
  const copy = makeFullCopy();
  if (!copy.collections.length) { $("fullout").innerHTML = '<p class="sum">Ainda não há nada para guardar.</p>'; return; }
  const name = "colecoes-" + new Date().toISOString().slice(0, 10) + ".txt", file = new File([JSON.stringify(copy)], name, { type: "text/plain" });   // .txt: phones let it be sent by WhatsApp or kept in Files
  if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ files: [file] }); copyMade(); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  copyMade(); $("fullout").innerHTML = '<p class="sum">Ficheiro ' + esc(name) + " guardado nas transferências.</p>";
});
$("fullfile").addEventListener("change", async () => {
  const f = $("fullfile").files[0]; $("fullfile").value = ""; fullCopy = null;      // emptied, so the same file can be chosen again
  if (!f) return;
  await settleTaps();
  const copy = collections().some((c) => damagedList(movesKey(c))) ? { refuse: DAMAGED } : f.size > 20e6 ? { refuse: "Este ficheiro é grande demais para ser uma cópia das coleções." } : readFullCopy(await f.text());
  if (copy.refuse) { $("fullout").innerHTML = '<p class="err">' + esc(copy.refuse) + "</p>"; return; }
  fullCopy = copy;
  $("fullout").innerHTML = '<div class="confirm"><p class="sum">Cópia de ' + esc(shortTime(copy.at)) + '. As coleções ficam assim:</p><ul class="log">' + copy.parts.map((p) => {
    const now = positive(tally(storedList(movesKey(p.c)), p.known)), a = sumOf(now), b = sumOf(p.target);
    return "<li><b>" + esc(p.c.title) + "</b>: " + (sameCounts(now, p.target) ? b + ", igual ao que tens" : p.isNew ? b + ", coleção nova neste telemóvel" : "de " + a + " para " + b) + "</li>";
  }).join("") + '</ul><div class="row"><button type="button" id="fullgo" class="btn gold big">Repor tudo</button><button type="button" id="fullno" class="alt">Cancelar</button></div></div>';
});
$("fullout").addEventListener("click", (e) => {
  if (e.target.id === "fullno") { fullCopy = null; $("fullout").innerHTML = ""; }
  if (e.target.id !== "fullgo" && e.target.id !== "fullundo") return;
  if (!canSave || (e.target.id === "fullgo" && !fullCopy)) return;
  if (!(e.target.id === "fullgo" ? restoreFull(fullCopy) : undoFull())) { $("fullout").innerHTML = '<p class="err">' + NO_ROOM + "</p>"; return; }
  tryWrite(NOTICE_KEY, e.target.id === "fullgo" ? "Cópia completa reposta." : "Reposição desfeita: as coleções estão como antes.");
  location.reload();                                        // everything is read again from what is saved
});
// After the page opens again: what happened, and the way back.
function showFullNotice() {
  const notice = readJson(NOTICE_KEY, ""), before = readJson(BEFORE_KEY, null);
  if (typeof notice === "string" && notice) { say(notice); try { localStorage.removeItem(NOTICE_KEY); } catch (e) {} $("history").open = true; }
  if (before && Array.isArray(before.parts)) $("fullout").innerHTML = '<p class="muted">Repuseste uma cópia completa a ' + esc(shortTime(before.at)) + '. <button type="button" id="fullundo" class="alt small btn">Desfazer</button></p>';
}
