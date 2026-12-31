// ---- One file with every collection: quantities, history, collections added by hand and promised cards ----
// The secret key of a shared link is never in the file: on another phone the link is made again.
const FULL_FORMAT = "colecoes-copia-completa", BEFORE_KEY = "colecoes-antes-da-reposicao", NOTICE_KEY = "colecoes-aviso";
const codesOf = (c) => c.id === COL.id ? ORDER : new Set(setOf(c).sections.flatMap((s) => s.codes));
const cleanCounts = (counts, known) => Object.fromEntries(Object.entries(qty(counts)).filter(([c]) => known.has(c)));
const damagedList = (key) => { const raw = localStorage.getItem(key); return !!raw && !Array.isArray(readJson(key, null)); };   // there is something, but it cannot be read
const storedList = (key) => { const l = readJson(key, []); return Array.isArray(l) ? l.filter((x) => x && typeof x === "object") : []; };
// Export must preserve every promise. Recovery deliberately keeps using storedList below,
// so a good earlier copy can still replace unreadable promises on this phone.
function readFullPromises(c, known) {
  try {
    const raw = localStorage.getItem(promisesKey(c));
    if (raw === null) return [];
    const promises = JSON.parse(raw);
    if (Array.isArray(promises) && promises.every((p) => promiseOk(p, known))) return promises;
  } catch (_) { /* an unreadable value must not become an empty backup */ }
  const error = new Error(L("Não foi possível ler as cartas prometidas de «") + titleOf(c) + L("». A cópia completa não foi criada. Os dados guardados foram conservados. Podes repor uma cópia completa anterior que esteja correta."));
  error.code = "FULL_PROMISES_UNREADABLE";
  throw error;
}
function makeFullCopy(photos = {}) {
  const catalogues = Catalogues.registry(localStorage.getItem(CATALOGUE_KEY));
  const parts = collections().map((c) => {
    const known = codesOf(c), moves = storedList(movesKey(c)).map((m) => ({ ...m, ...(m.add && { add: cleanCounts(m.add, known) }), ...(m.remove && { remove: cleanCounts(m.remove, known) }), id: typeof m.id === "string" ? m.id : newId(), at: String(m.at || "") }));
    const catalogue = c.catalogue && catalogues.find((d) => d.id === c.id);
    if (c.catalogue && !catalogue) throw new Error(L("Falta o catálogo desta coleção. Nada foi exportado."));
    return { id: c.id, title: c.title, total: c.total, word: c.word, cards: sumOf(positive(tally(moves, known))), moves, promises: readFullPromises(c, known), ...(catalogue && { catalogue }) };
  });
  return { format: FULL_FORMAT, version: 1, at: new Date().toISOString(), collections: parts.filter((p) => p.moves.length || ownOk(p) || p.catalogue || photos[p.id]), ...(Object.keys(photos).length && { photos }) };
}
// Reads a file without changing anything. Whatever is not exactly right refuses the whole file.
function readFullCopy(text) {
  let file; try { file = JSON.parse(text); } catch (e) { file = null; }
  const broken = { refuse: L("Este ficheiro está estragado ou incompleto. Nada foi mudado.") };
  if (!file || file.format !== FULL_FORMAT) return /"format"\s*:\s*"colecoes-copia-completa"/.test(text) ? broken : { refuse: L("Este ficheiro não é uma cópia completa das coleções. Nada foi mudado.") };
  if (file.version !== 1) return { refuse: L("Esta cópia foi feita por uma versão mais recente da app. Atualiza a página e tenta outra vez.") };
  if (!Array.isArray(file.collections) || !file.collections.length || new Set(file.collections.map((p) => p?.id)).size !== file.collections.length) return broken;
  const isMap = (o) => !!o && typeof o === "object" && !Array.isArray(o), photos = file.photos === undefined ? {} : file.photos;   // copies made before the photographs have none
  if (!isMap(photos) || !Object.entries(photos).every(([id, x]) => isMap(x) && file.collections.some((p) => p?.id === id))) return broken;
  let catalogues;
  try { catalogues = Catalogues.registry(localStorage.getItem(CATALOGUE_KEY)); }
  catch (e) { return { refuse: e.message }; }
  const parts = [], count = (o, known) => o == null || (typeof o === "object" && !Array.isArray(o) && Object.keys(qty(o)).length === Object.keys(o).length && Object.keys(o).every((c) => known.has(c)));
  for (const p of file.collections) {
    const built = BUILT_IN.find((c) => c.id === p?.id);
    let catalogue = null, existingCatalogue = null;
    if (p?.catalogue !== undefined) {
      const checked = Catalogues.validate(p.catalogue);
      if (built || !checked.ok || checked.value.id !== p.id) return broken;
      catalogue = checked.value; existingCatalogue = catalogues.find((d) => d.id === p.id);
      if (existingCatalogue && JSON.stringify(existingCatalogue) !== JSON.stringify(catalogue)) return { refuse: L("O catálogo de «") + catalogue.title + L("» é diferente do que está neste telemóvel. Usa uma cópia com o mesmo catálogo. Nada foi mudado.") };
    }
    if (!p || !(built || ownOk(p) || catalogue) || !Array.isArray(p.moves) || !Array.isArray(p.promises)) return broken;
    // The same collection may already be on this phone, added by hand: same name and size.
    const mark = built || catalogue ? "" : ownCollection(p).mark, c = built || (catalogue && Catalogues.collection(catalogue)) || collections().find((x) => x.own && x.id === p.id) || collections().find((x) => x.own && x.mark === mark) || ownCollection(p);
    const size = built || catalogue ? c : ownCollection({ ...c, total: Math.max(c.total, p.total) }), known = codesOf(built ? c : { ...size, id: "" });
    if (!p.moves.every((m) => m && typeof m === "object" && typeof m.id === "string" && typeof m.at === "string" && count(m.add, known) && count(m.remove, known))) return broken;
    const raw = tally(p.moves, known), target = positive(raw);
    if (Object.values(raw).some((n) => !Number.isSafeInteger(n) || n < 0)) return broken;
    if (sumOf(target) !== p.cards || !p.promises.every((x) => promiseOk(x, known))) return broken;
    const promised = new Map();
    for (const promise of p.promises) promised.set(promise.code, (promised.get(promise.code) || 0) + promise.n);
    if ([...promised].some(([code, n]) => n > Math.max(0, (target[code] || 0) - 1))) return broken;
    const pictures = Object.hasOwn(photos, p.id) ? photos[p.id] : {};
    if (!Object.entries(pictures).every(([c, x]) => known.has(c) && photoTextOk(x))) return broken;
    parts.push({ c: size, known, target, moves: p.moves, promises: p.promises, photos: pictures, ...(catalogue && { catalogue }), isNew: catalogue ? !existingCatalogue : !built && !ownList().some((x) => x.id === c.id) });
  }
  if (new Set([...catalogues.map((d) => d.id), ...parts.filter((p) => p.catalogue).map((p) => p.c.id)]).size > Catalogues.MAX_CATALOGUES) return { refuse: L("Esta cópia ultrapassa o limite de catálogos neste telemóvel. Nada foi mudado.") };
  return { at: file.at, parts, source: text };
}
// Histories are joined, never replaced, and one more entry brings the quantities to exactly `target`.
function movesToReach(c, known, target, extra) {
  const moves = mergeMoves(storedList(movesKey(c)), extra), d = difference(tally(moves, known), target);
  if (Object.keys(d.add).length || Object.keys(d.remove).length) moves.push({ type: "restore", ...d, note: "cópia completa", id: newId(), at: new Date().toISOString(), undone: false });
  return JSON.stringify(moves);
}
const ownEntry = ({ id, title, total, word }) => ({ id, title, total, word });
function restoreFull(copy, photoNote = "") {
  const entries = {}, before = { at: new Date().toISOString(), own: ownList(), parts: [], ...(photoNote && { photos: photoNote }) }, own = new Map(ownList().map((o) => [o.id, o]));
  const catalogueRaw = localStorage.getItem(CATALOGUE_KEY), catalogues = new Map(Catalogues.registry(catalogueRaw).map((d) => [d.id, d]));
  if (copy.parts.some((p) => p.catalogue)) before.catalogues = catalogueRaw;
  for (const p of copy.parts) {
    before.parts.push({ id: p.c.id, owned: positive(tally(storedList(movesKey(p.c)), p.known)), promises: storedList(promisesKey(p.c)), promisesRaw: localStorage.getItem(promisesKey(p.c)), ...(p.catalogue && { catalogueNew: !catalogues.has(p.c.id) }) });
    entries[movesKey(p.c)] = movesToReach(p.c, p.known, p.target, p.moves);
    entries[promisesKey(p.c)] = p.promises.length ? JSON.stringify(p.promises) : null;
    if (p.c.own) own.set(p.c.id, ownEntry(p.c));
    if (p.catalogue) catalogues.set(p.c.id, p.catalogue);
  }
  if (own.size) entries[OWN_KEY] = JSON.stringify([...own.values()]);
  if (copy.parts.some((p) => p.catalogue)) entries[CATALOGUE_KEY] = JSON.stringify([...catalogues.values()]);
  entries[BEFORE_KEY] = JSON.stringify(before);
  return writeAll(entries);
}
function undoFull() {
  const before = readJson(BEFORE_KEY, null), entries = { [BEFORE_KEY]: null };
  if (!before) return false;
  for (const p of before.parts) {
    const c = collections().find((x) => x.id === p.id); if (!c) continue;
    entries[movesKey(c)] = movesToReach(c, codesOf(c), p.owned, []);
    // A recovery may replace damaged data. Undo must restore those exact unknown
    // bytes, not reinterpret them as no promises. Older undo snapshots stay valid.
    if (Object.prototype.hasOwnProperty.call(p, "promisesRaw")) {
      if (p.promisesRaw !== null && typeof p.promisesRaw !== "string") return writeProblem(L("A cópia anterior à reposição está estragada. Nada foi mudado."));
      entries[promisesKey(c)] = p.promisesRaw;
    } else entries[promisesKey(c)] = p.promises.length ? JSON.stringify(p.promises) : null;
    // a collection that only came with the copy leaves the list again; its history stays saved
  }
  const came = before.parts.filter((p) => !Object.keys(p.owned).length && !before.own.some((o) => o.id === p.id)).map((p) => p.id);
  entries[OWN_KEY] = JSON.stringify(ownList().filter((o) => !came.includes(o.id)));
  if (Object.prototype.hasOwnProperty.call(before, "catalogues")) {
    const previous = new Map(Catalogues.registry(before.catalogues).map((d) => [d.id, d]));
    const current = new Map(Catalogues.registry(localStorage.getItem(CATALOGUE_KEY)).map((d) => [d.id, d]));
    for (const p of before.parts) if (p.catalogueNew) current.delete(p.id); else if (previous.has(p.id)) current.set(p.id, previous.get(p.id));
    entries[CATALOGUE_KEY] = current.size ? JSON.stringify([...current.values()]) : before.catalogues;
  }
  return writeAll(entries);
}

const NO_ROOM = "Não há espaço neste telemóvel para repor a cópia. Nada foi mudado.";
const FULL_PENDING = "Há toques por guardar. A cópia não foi criada nem reposta. Espera que fiquem guardados e tenta outra vez.";
let fullCopy = null, fullBusy = false, fullRead = 0;
const fullError = (text) => { $("fullout").innerHTML = '<p class="err">' + esc(L(text)) + "</p>"; };
// The review describes a particular saved state, not just the quantities visible in one collection.
function fullStateStamp() {
  Catalogues.registry(localStorage.getItem(CATALOGUE_KEY));
  const keys = new Set([OWN_KEY, CATALOGUE_KEY, BEFORE_KEY]);
  for (const c of collections()) { keys.add(movesKey(c)); keys.add(promisesKey(c)); }
  return JSON.stringify([...keys].sort().map((k) => [k, localStorage.getItem(k)]));
}
// A tap may arrive while waiting for the writer lock. Settle outside it, then only run a synchronous callback.
async function withSettledFullState(fn) {
  const pending = {};
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!(await settleTaps())) { fullError(FULL_PENDING); return false; }
    const result = await withCollectionWrite(() => Object.keys(TAP).length ? pending : fn());
    if (result !== pending) {
      if (result === false) fullError(collectionWriteMessage(L("Não foi possível preparar a cópia. Tenta outra vez.")));
      return result;
    }
  }
  fullError(FULL_PENDING); return false;
}
function photosInCopy(copy) {
  const n = copy.parts.reduce((sum, p) => sum + Object.keys(p.photos || {}).length, 0);
  return !n ? "" : "<li>" + plural(n, L("fotografia"), L("fotografias")) + (CONFIG.photos ? L(": ficam no lugar das que tens das mesmas cartas; as outras não mudam") : L(": esta página não as usa")) + "</li>";
}
function showFullReview(copy, changed = false) {
  fullCopy = { ...copy, stamp: fullStateStamp() };
  $("fullout").innerHTML = '<div class="confirm">' + (changed ? L('<p class="err">O álbum mudou desde que viste a cópia. Revê as quantidades e confirma outra vez.</p>') : "") + L('<p class="sum">Cópia de ') + esc(shortTime(copy.at)) + L('. As coleções ficam assim:</p><ul class="log">') + copy.parts.map((p) => {
    const now = positive(tally(storedList(movesKey(p.c)), p.known)), a = sumOf(now), b = sumOf(p.target);
    return "<li><b>" + esc(titleOf(p.c)) + "</b>: " + (sameCounts(now, p.target) ? b + L(", igual ao que tens") : p.isNew ? b + L(", coleção nova neste telemóvel") : (LANGUAGE === "en" ? "from " + a + " to " + b : "de " + a + " para " + b)) + "</li>";
  }).join("") + photosInCopy(copy) + L('</ul><div class="row"><button type="button" id="fullgo" class="btn gold big">Repor tudo</button><button type="button" id="fullno" class="alt">Cancelar</button></div></div>');
}
$("fullsave").addEventListener("click", async () => {
  // Refuse known damage before settling pending taps. makeFullCopy reads again under
  // the writer lock, because another tab may change promises while this one waits.
  try { for (const c of collections()) readFullPromises(c, codesOf(c)); }
  catch (e) { if (e.code !== "FULL_PROMISES_UNREADABLE") throw e; fullError(e.message); return; }
  if (!(await settleTaps())) { fullError(FULL_PENDING); return; }
  let photos;
  try { photos = await photosToCopy(); } catch (e) { fullError("Não foi possível ler as tuas fotografias. A cópia não foi criada, para não ficar incompleta. Tenta outra vez."); return; }
  const result = await withSettledFullState(() => {
    if (collections().some((c) => damagedList(movesKey(c)))) { say(DAMAGED); return { refuse: DAMAGED }; }
    try { return { copy: makeFullCopy(photos) }; }
    catch (e) { if (e.code !== "FULL_PROMISES_UNREADABLE") throw e; return { refuse: e.message }; }
  });
  if (!result || result.refuse) { if (result?.refuse) fullError(result.refuse); return; }
  const copy = result.copy;
  if (!copy.collections.length) { $("fullout").innerHTML = L('<p class="sum">Ainda não há nada para guardar.</p>'); return; }
  const name = "colecoes-" + new Date().toISOString().slice(0, 10) + ".txt", file = new File([JSON.stringify(copy)], name, { type: "text/plain" });   // .txt: phones let it be sent by WhatsApp or kept in Files
  if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ files: [file] }); copyMade(); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  copyMade(); $("fullout").innerHTML = L('<p class="sum">Ficheiro ') + esc(name) + L(" guardado nas transferências.</p>");
});
$("fullfile").addEventListener("change", async () => {
  const f = $("fullfile").files[0], request = ++fullRead; $("fullfile").value = ""; fullCopy = null;      // emptied, so the same file can be chosen again
  $("fullout").innerHTML = "";
  if (!f) return;
  if (f.size > 150e6) { fullError(L("Este ficheiro é grande demais para ser uma cópia das coleções.")); return; }
  if (!(await settleTaps())) { fullError(FULL_PENDING); return; }
  let text;
  try { text = await f.text(); } catch (e) { if (request === fullRead) fullError(L("Não foi possível ler o ficheiro. Escolhe-o outra vez.")); return; }
  if (request !== fullRead) return;
  await withSettledFullState(() => {
    if (request !== fullRead) return { cancelled: true };
    const copy = collections().some((c) => damagedList(movesKey(c))) ? { refuse: DAMAGED } : readFullCopy(text);
    if (copy.refuse) { fullError(copy.refuse); return { refused: true }; }
    showFullReview(copy); return { reviewed: true };
  });
});
$("fullout").addEventListener("click", async (e) => {
  if (e.target.id === "fullno") { fullRead++; fullCopy = null; $("fullout").innerHTML = ""; }
  if (e.target.id !== "fullgo" && e.target.id !== "fullundo") return;
  if (fullBusy || !canSave || (e.target.id === "fullgo" && !fullCopy)) return;
  fullBusy = true;
  const restoring = e.target.id === "fullgo", reviewed = fullCopy;
  try {
    // The photographs go first; if anything after them does not happen, settlePhotos() takes them back.
    const outcome = await withPhotoLock(async () => {
    let note = "";
    if (restoring) try { note = await bringPhotos(reviewed.parts); } catch (e) { fullError(NO_ROOM); return null; }
    const result = await withSettledFullState(() => {
      if (collections().some((c) => damagedList(movesKey(c)))) { fullError(DAMAGED); return { refused: true }; }
      if (restoring) {
        if (fullCopy !== reviewed) return { cancelled: true };
        const fresh = readFullCopy(reviewed.source);
        if (fresh.refuse) { fullCopy = null; fullError(fresh.refuse); return { refused: true }; }
        if (reviewed.stamp !== fullStateStamp()) { showFullReview(fresh, true); return { changed: true }; }
        if (!restoreFull(fresh, note)) return { failed: true };
      } else if (!undoFull()) return { failed: true };
      return { applied: true };
    });
    if (note || !restoring) await settlePhotos().catch(() => {});        // tried again when the page opens
    return result;
    });
    const result = outcome;
    if (result?.failed) { fullError(collectionWriteMessage(NO_ROOM)); return; }
    if (!result?.applied) return;
    tryWrite(NOTICE_KEY, restoring ? L("Cópia completa reposta.") : L("Reposição desfeita: as coleções estão como antes."));
    location.reload();                                      // pending taps were settled before the transaction
  } finally { fullBusy = false; }
});
// After the page opens again: what happened, and the way back.
function showFullNotice() {
  const notice = readJson(NOTICE_KEY, ""), before = readJson(BEFORE_KEY, null);
  if (typeof notice === "string" && notice) { say(notice); try { localStorage.removeItem(NOTICE_KEY); } catch (e) {} $("history").open = true; }
  if (before && Array.isArray(before.parts)) $("fullout").innerHTML = L('<p class="muted">Repuseste uma cópia completa a ') + esc(shortTime(before.at)) + L('. <button type="button" id="fullundo" class="alt small btn">Desfazer</button></p>');
}
