// ---- Add cards: the reader reads the photos on this phone; you check every number before it is added ----
let found = [], fid = 0;
let reading = false;
const VENDOR = () => new URL("vendor/tesseract/", document.baseURI).href;
async function cropBlob(canvas, b) {
  const pad = 0.02 * (b.y1 - b.y0);
  const x0 = Math.max(0, b.x0 - pad), y0 = Math.max(0, b.y0 - pad), x1 = Math.min(canvas.width, b.x1 + pad), y1 = Math.min(canvas.height, b.y1 + pad);
  const s = Math.min(1, 640 / (y1 - y0));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round((x1 - x0) * s)); c.height = Math.max(1, Math.round((y1 - y0) * s));
  const g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(canvas, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob((bl) => { c.width = 0; c.height = 0; ok(bl); }, "image/jpeg", 0.82));
}
async function readPhotos(files) {
  if (reading || !files.length) return;
  reading = true;
  $("addout").innerHTML = "";
  const st = $("readstatus");
  let reader;
  try {
    st.textContent = W("A preparar o leitor de cartas…");
    reader = await loadScript("reader/reader.js", "IdolosReader");
    await Promise.race([
      reader.warm(VENDOR(), (s, p) => { if (/load|init/i.test(s)) st.textContent = W("A preparar o leitor de cartas (só da primeira vez)… ") + Math.round((p || 0) * 100) + "%"; }),
      new Promise((_, fail) => setTimeout(() => fail(new Error("slow")), 90000))
    ]);
  } catch (e) {
    st.textContent = W("O leitor de cartas não funciona aqui. Escreve os números na caixa acima.");
    reading = false;
    return;
  }
  let n = 0, cards = 0;
  for (const file of files) {
    n++;
    st.textContent = L("A ler a fotografia ") + n + L(" de ") + files.length + "…";
    try {
      const canvas = await imageCanvas(file, 4200);
      const r = await reader.readPhoto(canvas, VENDOR());
      for (const c of r.cards) {
        const blob = await cropBlob(canvas, c.box);
        const ok = c.code && c.options.length <= 1;
        found.push({ id: ++fid, blob, url: blob ? URL.createObjectURL(blob) : "", code: c.code || "", how: ok ? "read" : c.code ? "check" : "none", inc: true });
        cards++;
      }
      if (!r.cards.length) st.textContent = W("Nenhuma carta encontrada na fotografia ") + n + ".";
      canvas.width = 0; canvas.height = 0;
    } catch (e) {
      found.push({ id: ++fid, blob: null, url: "", code: "", how: "none", inc: false, failed: file.name || L("uma fotografia") });
    }
    renderFound();
  }
  const ask = found.filter((f) => f.how !== "read" && f.inc).length;
  st.textContent = plural(files.length, W("fotografia lida"), L("fotografias lidas")) + ": " + plural(cards, W("carta encontrada"), W("cartas encontradas")) + "." + (ask ? L(" Confirma ") + (ask === 1 ? W("a carta") : L("as ") + ask + W(" cartas")) + L(" com contorno amarelo.") : L(" Confirma os números e toca em Adicionar."));
  reading = false;
}
function addTyped() {
  if (looksLikeCopy(state.addtype)) {
    const copy = state.addtype; state.addtype = $("addtype").value = ""; save(); offerRestore(copy);
    return;
  }
  const r = readCodes(state.addtype, true);
  if (!r.codes.length) { $("readstatus").textContent = r.unknown.length ? L("Não são desta coleção: ") + r.unknown.join(", ") + "." : W("Escreve os números das cartas novas."); return; }
  for (const c of r.codes) found.push({ id: ++fid, blob: null, url: "", code: c, how: "typed", inc: true });
  state.addtype = $("addtype").value = ""; save();
  $("readstatus").textContent = r.unknown.length ? L("Não são desta coleção: ") + r.unknown.join(", ") + "." : "";
  renderFound();
}
const normCode = (s) => { const r = readCodes(String(s)); return r.codes.length === 1 && !r.unknown.length ? r.codes[0] : ""; };
function foundHint(f) {
  if (f.failed) return L("Não foi possível ler esta fotografia.");
  const c = normCode(f.code);
  if (!f.code.trim()) return f.how === "none" ? W("Escreve o número desta carta.") : "";
  if (!c) return L("Este número não existe nesta coleção.");
  const already = found.filter((x) => x.inc && x.id < f.id && normCode(x.code) === c).length;
  const total = held(c) + already;
  const what = total ? W("Já tens: fica repetida.") : W("Carta nova para o teu álbum.");
  return (f.how === "check" ? L("Confirma este número. ") : f.how === "read" ? L("Lido na fotografia. ") : "") + what;
}
function renderFound() {
  $("found").innerHTML = found.map((f) => {
    const c = normCode(f.code);
    const ask = f.inc && (f.how !== "read" && f.how !== "typed" || (f.code && !c));
    return '<li class="' + (f.inc ? "" : "skip ") + (ask ? "ask" : "") + '" data-id="' + f.id + '">' +
      (f.url ? '<img src="' + esc(f.url) + W('" alt="Carta ') + esc(f.code || W("não lida")) + '">' : '<span class="nophoto">' + (f.how === "typed" ? L("Escrita") : L("Sem fotografia")) + "</span>") +
      '<input class="num" data-num="' + f.id + '" value="' + esc(f.code) + W('" inputmode="text" autocapitalize="characters" aria-label="Número da carta">') +
      '<span class="hint" data-hint="' + f.id + '">' + esc(foundHint(f)) + "</span>" +
      '<label class="inc"><input type="checkbox" data-inc="' + f.id + '"' + (f.inc ? " checked" : "") + W(">Adicionar esta carta</label></li>");
  }).join("");
  updateAddBar();
}
function addable() { return found.filter((f) => f.inc && normCode(f.code)); }
function updateAddBar() {
  const ok = addable(), bad = found.filter((f) => f.inc && !normCode(f.code));
  $("addbar").hidden = !found.length;
  $("addgo").disabled = !ok.length || bad.length > 0;
  $("addgo").textContent = L("Adicionar ") + plural(ok.length, W("carta"), W("cartas"));
  if (found.length) $("addout").innerHTML = bad.length ? '<p class="err">' + plural(bad.length, W("carta precisa"), W("cartas precisam")) + L(" de número, ou desmarca.</p>") : "";
}
function clearFound() { for (const f of found) if (f.url) URL.revokeObjectURL(f.url); found = []; renderFound(); }
async function addFound() {
  const ok = addable();
  if (!ok.length) return;
  if (!canSave) { $("addout").innerHTML = L('<p class="err">Esta página não consegue guardar.</p>'); return; }
  $("addgo").disabled = true;
  const add = countOf(ok.map((f) => normCode(f.code))), fromPhotos = ok.filter((f) => f.blob).length;
  await settleTaps();
  try {
    await saveMove({ type: fromPhotos ? "photos" : "typed", add, note: inPortuguese(fromPhotos ? plural(fromPhotos, "carta", "cartas") + " de fotografias" : "escritas") });
  } catch (e) {
    $("addout").innerHTML = W('<p class="err">Não foi possível guardar as cartas. Nada foi adicionado. Tenta outra vez.</p>');
    $("addgo").disabled = false; return;
  }
  clearFound(); $("readstatus").textContent = "";
  $("addout").innerHTML = W('<div class="done"><p class="sum">Adicionadas: ') + esc(spell(add)) + ".</p></div>";
}
$("photos").addEventListener("change", () => { const fs = [...$("photos").files]; $("photos").value = ""; readPhotos(fs); });
$("addtype").addEventListener("input", () => { state.addtype = $("addtype").value; save(); });
$("addtype").addEventListener("keydown", (e) => { if (e.key === "Enter") addTyped(); });
$("addtypebtn").addEventListener("click", addTyped);
$("found").addEventListener("input", (e) => {
  const id = Number(e.target.dataset.num || e.target.dataset.inc);
  const f = found.find((x) => x.id === id);
  if (!f) return;
  if (e.target.dataset.num) { f.code = e.target.value.trim().toUpperCase(); if (f.how === "none" || f.how === "check") f.how = "typed"; }
  if (e.target.dataset.inc) { f.inc = e.target.checked; e.target.closest("li").classList.toggle("skip", !f.inc); }
  for (const x of found) { const h = document.querySelector('[data-hint="' + x.id + '"]'); if (h) h.textContent = foundHint(x); }
  const li = e.target.closest("li");
  li.classList.toggle("ask", f.inc && !normCode(f.code));
  updateAddBar();
});
$("addgo").addEventListener("click", addFound);
$("addcancel").addEventListener("click", () => { clearFound(); $("readstatus").textContent = ""; $("addout").innerHTML = ""; });
