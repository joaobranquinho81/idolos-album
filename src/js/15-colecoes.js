// ---- Choosing and adding collections ----
function dressPage() {
  document.title = COL.title;
  $("coltitle").textContent = COL.title;
  $("colbtn").setAttribute("aria-label", COL.title + ": mudar ou juntar coleção");
  $("quickadd").placeholder = COL.ask; $("q").placeholder = "Escreve números: " + COL.example; $("addtype").placeholder = COL.ask;
  $("dget").placeholder = $("dgive").placeholder = COL.ask; $("friend").placeholder = COL.lists; $("rsttext").placeholder = COL.title + " · cópia: " + COL.copy;
  if (COL.catalogue) {
    $("q").placeholder = "Código ou nome: " + COL.example;
    $("pcodes").placeholder = COL.ask;
    $("rsttext").placeholder = COL.title + " · " + COL.mark.replace(/TROCA$/, "COPIA") + " · cópia: " + COL.copy;
  }
  $("catalogue-info").hidden = !COL.catalogue && !catalogueLinkRequested;
  $("catalogue-info").textContent = COL.catalogue
    ? COL.baseTotal + " de base" + (COL.optionalTotal ? " + " + COL.optionalTotal + " opcionais" : "") + " · " + COL.total + " códigos no total. Troca por texto ou QR com a mesma revisão do catálogo nos dois telemóveis. Os catálogos importados ainda não usam o link familiar em direto."
    : catalogueLinkRequested ? "Este link refere-se a um catálogo importado. Estes catálogos usam listas e QR dentro da app; ainda não têm link familiar em direto. O teu álbum local continua aberto." : "";
  if (COL.id !== "idolos") {                                            // the photo reader only knows the Ídolos cards
    $("photos").closest(".row").hidden = true;
    $("add-how").textContent = "Escreve os números das cartas novas e confirma antes de as juntar.";
  }
  if (SET.grouped) $("gridbtn").hidden = true;                    // the teams already open and close one by one
  if (COL.word === "cromo") {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: (n) => /^(SCRIPT|STYLE)$/.test(n.nodeName) || ["cols", "community", "finish-plan", "library"].includes(n.id) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.nodeType === 3) { const v = W(n.data); if (v !== n.data) n.data = v; }
      else for (const a of ["aria-label", "placeholder"]) if (n.hasAttribute(a)) n.setAttribute(a, W(n.getAttribute(a)));
    }
  }
  if (location.hash.startsWith("#ver=") && SYNC) $("colbtn").disabled = true;
}
// How many different cards each collection has, also those that are not open: read only, never written.
function progressOf(c) {
  const have = c.id === COL.id ? ALL.filter((x) => held(x) > 0) : Object.keys(positive(tally(storedList(movesKey(c)), codesOf(c))));
  return have.length;
}
let editing = "";
function drawCollections() {
  $("collist").innerHTML = collections().map((c) => { const n = progressOf(c);
    return '<div class="colrow"><button type="button" class="pick" data-pick="' + esc(c.id) + '"' + (c.id === COL.id ? ' aria-current="true"' : "") + "><span>" + esc(c.title) + "</span><small>" + (n ? n + " de " + c.total : "começar · " + c.total) + '</small><span class="meter" aria-hidden="true"><i style="width:' + (100 * n / c.total) + '%"></i></span></button>' +
      (c.own ? '<button type="button" class="alt" data-edit="' + esc(c.id) + '" aria-label="Mudar ' + esc(c.title) + '">Mudar</button>' : "") + "</div>"; }).join("");
  $("catstatus").textContent = catalogueReadError;
  $("catfile").disabled = !!catalogueReadError;
}
function editCollection(id) {
  const o = ownList().find((x) => x.id === id); editing = o ? id : "";
  $("colname").value = o ? o.title : ""; $("colsize").value = o ? o.total : ""; $(o && o.word === "cromo" ? "colw-s" : "colw-c").checked = true;
  $("colnew").querySelector("summary").textContent = o ? "Mudar " + o.title : "Juntar outra coleção";
  $("colform").querySelector("[type=submit]").textContent = o ? "Guardar" : "Juntar"; $("colcancel").hidden = !o; $("colmsg").textContent = "";
  $("colnew").open = !!o; if (o) $("colname").focus();
}
async function openCollection(id) {
  if (id === COL.id) { $("cols").close(); return; }
  if (canSave && !(await settleTaps())) { $("cols").close(); say("Há alterações por guardar. Tenta outra vez."); return; }
  try { localStorage.setItem(CHOICE_KEY, id); } catch (e) { $("cols").close(); say("Este telemóvel não está a deixar guardar."); return; }
  location.reload();
}
$("colbtn").addEventListener("click", () => { clearCatalogueReview(); editCollection(""); drawCollections(); $("cols").showModal(); });
$("colclose").addEventListener("click", () => $("cols").close());
$("cols").addEventListener("click", (e) => {
  if (e.target === $("cols")) { $("cols").close(); return; }
  const p = e.target.closest("[data-pick]"), m = e.target.closest("[data-edit]");
  if (p) openCollection(p.dataset.pick); else if (m) editCollection(m.dataset.edit);
});
$("colcancel").addEventListener("click", () => editCollection(""));
$("colform").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = $("colname").value.trim().replace(/\s+/g, " ").slice(0, 40), total = Number($("colsize").value), word = $("colw-s").checked ? "cromo" : "carta", all = ownList(), tell = (s) => { $("colmsg").textContent = s; };
  if (!title || !/[\p{L}\p{N}]/u.test(title)) return tell("Escreve o nome da coleção.");
  if (!sizeOk(total)) return tell("O último número tem de estar entre 1 e 999.");
  if (collections().some((c) => c.id !== editing && plain(c.title) === plain(title))) return tell("Já tens uma coleção com este nome.");
  const old = all.find((x) => x.id === editing);
  if (old && total < old.total) {                            // never hide something that is already in the album
    const top = Math.max(0, ...storedList(movesKey(ownCollection(old))).flatMap((m) => Object.keys(qty(m.add))).map(Number));
    if (top > total) return tell("Já registaste o número " + top + ". O último número não pode ser menor.");
  }
  const id = old ? old.id : "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const next = old ? all.map((x) => x.id === id ? { ...x, title, total, word } : x) : [...all, { id, title, total, word }];
  if (!tryWrite(OWN_KEY, next)) return tell("Não ficou guardado. Tenta outra vez.");
  if (!old) { openCollection(id); return; }
  if (id === COL.id) { settleTaps().then(() => location.reload()); return; }
  editCollection(""); drawCollections();
});
