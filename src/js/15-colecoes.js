// ---- Choosing and adding collections ----
// The texts written in the page itself: remembered as they came, so the language can change at any moment.
let pageTexts = null, pageOpened = false;
function dressTexts() {
  if (!pageTexts) {
    pageTexts = [];
    const add = (root, say) => {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: (n) => /^(SCRIPT|STYLE)$/.test(n.nodeName) || (n !== root && ["cols", "community", "finish-plan", "library"].includes(n.id)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (n.nodeType === 3) { if (/\S/.test(n.data)) pageTexts.push([n, "", n.data, say]); }
        else for (const a of ["aria-label", "placeholder"]) if (n.hasAttribute(a)) pageTexts.push([n, a, n.getAttribute(a), say]);
      }
    };
    add(document.body, W); add($("cols"), L);
  }
  for (const [n, attribute, text, say] of pageTexts) if (attribute) n.setAttribute(attribute, say(text)); else if (n.data !== say(text)) n.data = say(text);
  document.documentElement.lang = LANGUAGE === "en" ? "en-GB" : "pt-PT";
  $("langbtn").textContent = LANGUAGE === "en" ? "PT" : "EN"; $("langbtn").lang = LANGUAGE === "en" ? "pt" : "en";
  $("langbtn").setAttribute("aria-label", LANGUAGE === "en" ? "Mudar para português" : "Change to English");
}
function dressPage() {
  dressTexts();
  document.title = $("coltitle").textContent = titleOf(COL);
  $("colbtn").setAttribute("aria-label", titleOf(COL) + L(": mudar ou juntar coleção"));
  const ask = COL.catalogue ? L("Códigos: ") + COL.example : W(COL.ask), lists = COL.catalogue ? L("Repetidas: ") + COL.example + "\n" + L("Faltam: ") + COL.example : W(COL.lists);
  $("quickadd").placeholder = $("addtype").placeholder = ask; $("q").placeholder = L("Escreve números: ") + COL.example;
  $("dget").placeholder = $("dgive").placeholder = ask; $("friend").placeholder = lists; $("rsttext").placeholder = COL.title + " · cópia: " + COL.copy;
  if (COL.catalogue) {
    $("q").placeholder = L("Código ou nome: ") + COL.example;
    $("pcodes").placeholder = ask;
    $("rsttext").placeholder = COL.title + " · " + COL.mark.replace(/TROCA$/, "COPIA") + " · cópia: " + COL.copy;
  }
  $("catalogue-info").hidden = !COL.catalogue && !catalogueLinkRequested;
  $("catalogue-info").textContent = COL.catalogue
    ? COL.baseTotal + L(" de base") + (COL.optionalTotal ? " + " + COL.optionalTotal + L(" opcionais") : "")
    : catalogueLinkRequested ? L("Este link refere-se a um catálogo importado. Estes catálogos usam listas e QR dentro da app; ainda não têm link familiar em direto. O teu álbum local continua aberto.") : "";
  if (COL.catalogue && officialListOf(COL.id)) $("catalogue-info").insertAdjacentHTML("beforeend", ' · <a href="' + esc(officialListOf(COL.id)) + '" target="_blank" rel="noopener noreferrer">' + L("Lista oficial (PDF)") + "</a>");
  if (COL.id !== "idolos") {                                            // the photo reader only knows the Ídolos cards
    $("photos").closest(".row").hidden = true;
    $("add-how").textContent = W("Escreve os números das cartas novas e confirma antes de as juntar.");
  }
  if (SET.grouped) $("gridbtn").hidden = true;                    // the teams already open and close one by one
  if (location.hash.startsWith("#ver=") && SYNC) $("colbtn").disabled = true;
  pageOpened = true;
}
// The choice is made in one place (the Community window keeps it); the whole page follows, without opening again.
document.addEventListener("collectibles-language-change", (e) => {
  const next = e.detail?.language === "en" ? "en" : "pt";
  if (next === LANGUAGE) return;
  LANGUAGE = next;
  if (!pageOpened) return;
  state.lang = next; delete state.listLang; if (!VIEW) save();
  dressPage(); dressSend(); showState(savedState); say(said);
  gridKey = ""; render(); renderQr(); quickPreview(); renderFound(); renderShare(); renderFollows(); remindCopy();
  if (VIEW) { VIEW.shown = false; $("who").textContent = $("viewname").value; pullView(); }
  if ($("cols").open) drawCollections();
  if (!fullCopy) { $("fullout").innerHTML = ""; showFullNotice(); }
});
$("langbtn").addEventListener("click", () => {
  const choice = $("community-language"); choice.value = LANGUAGE === "en" ? "pt" : "en"; choice.dispatchEvent(new Event("change"));
});
// How many different cards each collection has, also those that are not open: read only, never written.
function progressOf(c) {
  const have = c.id === COL.id ? ALL.filter((x) => held(x) > 0) : Object.keys(positive(tally(storedList(movesKey(c)), codesOf(c))));
  return have.length;
}
let editing = "";
// The cover of an album: its picture in copies made with pictures, otherwise drawn from its name.
const initials = (title) => title.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 2).map((w) => (/^\d/.test(w) ? w.slice(-2) : w[0])).join("").toUpperCase();
const coverMarkup = (c) => '<span class="cover" aria-hidden="true">' + "<i>" + esc(initials(titleOf(c))) + "</i>" + (coverOf(c.id) ? '<img src="' + esc(coverOf(c.id)) + '" alt="" loading="lazy" decoding="async">' : "") + "</span>";
// Catalogue files are a tool for whoever looks after the app. That door opens with an address and stays open on this phone only.
const ADMIN_KEY = "colecoes-administrador";
if (location.hash === "#administrador") { try { localStorage.setItem(ADMIN_KEY, "1"); } catch (e) {} history.replaceState(null, "", location.pathname); }
const isAdmin = () => { try { return localStorage.getItem(ADMIN_KEY) === "1"; } catch (e) { return false; } };
$("adminoff").addEventListener("click", () => { try { localStorage.removeItem(ADMIN_KEY); } catch (e) {} clearCatalogueReview(); $("adminbox").hidden = true; });
function drawCollections() {
  $("adminbox").hidden = !isAdmin();
  $("collist").innerHTML = collections().map((c) => { const n = progressOf(c);
    return '<div class="colrow"><button type="button" class="pick" data-pick="' + esc(c.id) + '"' + (c.id === COL.id ? ' aria-current="true"' : "") + ">" + coverMarkup(c) + "<span>" + esc(titleOf(c)) + "</span><small>" + (n ? n + L(" de ") + c.total : L("começar · ") + c.total) + '</small><span class="meter" aria-hidden="true"><i style="width:' + (100 * n / c.total) + '%"></i></span></button>' +
      (c.own ? '<button type="button" class="alt" data-edit="' + esc(c.id) + L('" aria-label="Mudar ') + esc(c.title) + L('">Mudar</button>') : "") + "</div>"; }).join("");
  $("catstatus").textContent = catalogueReadError;
  $("catfile").disabled = !!catalogueReadError;
}
function editCollection(id) {
  const o = ownList().find((x) => x.id === id); editing = o ? id : "";
  $("colname").value = o ? o.title : ""; $("colsize").value = o ? o.total : ""; $(o && o.word === "cromo" ? "colw-s" : "colw-c").checked = true;
  $("colnew").querySelector("summary").textContent = o ? L("Mudar ") + o.title : L("Criar uma coleção minha");
  $("colform").querySelector("[type=submit]").textContent = o ? L("Guardar") : L("Juntar"); $("colcancel").hidden = !o; $("colmsg").textContent = "";
  $("colnew").open = !!o; if (o) $("colname").focus();
}
async function openCollection(id) {
  if (id === COL.id) { $("cols").close(); return; }
  if (canSave && !(await settleTaps())) { $("cols").close(); say("Há alterações por guardar. Tenta outra vez."); return; }
  try { localStorage.setItem(CHOICE_KEY, id); } catch (e) { $("cols").close(); say("Este telemóvel não está a deixar guardar."); return; }
  reloadPage();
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
  if (!title || !/[\p{L}\p{N}]/u.test(title)) return tell(L("Escreve o nome da coleção."));
  if (!sizeOk(total)) return tell(L("O último número tem de estar entre 1 e 999."));
  if (collections().some((c) => c.id !== editing && plain(c.title) === plain(title))) return tell(L("Já tens uma coleção com este nome."));
  const old = all.find((x) => x.id === editing);
  if (old && total < old.total) {                            // never hide something that is already in the album
    const top = Math.max(0, ...storedList(movesKey(ownCollection(old))).flatMap((m) => Object.keys(qty(m.add))).map(Number));
    if (top > total) return tell(L("Já registaste o número ") + top + L(". O último número não pode ser menor."));
  }
  const id = old ? old.id : "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const next = old ? all.map((x) => x.id === id ? { ...x, title, total, word } : x) : [...all, { id, title, total, word }];
  if (!tryWrite(OWN_KEY, next)) return tell(L("Não ficou guardado. Tenta outra vez."));
  if (!old) { openCollection(id); return; }
  if (id === COL.id) { settleTaps().then(() => reloadPage()); return; }
  editCollection(""); drawCollections(); refreshShelf();
});
