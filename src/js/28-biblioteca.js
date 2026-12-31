// An embedded release directory, separate from the collector's saved albums.
// Browsing reads only. Adding opens the existing reviewed catalogue installer.
const CATALOGUE_LIBRARY_CONTENT = {/*BIBLIOTECA*/};
(function catalogueLibraryView() {
  "use strict";
  const byId = (id) => document.getElementById(id), dialog = byId("library");
  if (!dialog || typeof CatalogueLibraryModel === "undefined" || typeof CommunityI18n === "undefined") return;
  let language = "pt", sessionLanguage = null, opener = null, returnFocus = true, previousEntries = [];
  const tx = (pt, en) => language === "en" ? en : pt;
  const viewing = () => typeof VIEW !== "undefined" && VIEW;
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const tell = (message) => { byId("library-message").textContent = message; byId("library-message").hidden = !message; };
  function resolveLanguage() {
    if (sessionLanguage) return sessionLanguage;
    let preference = "auto";
    try { preference = localStorage.getItem("collectibles.language.v1") || "auto"; } catch (_) {}
    return CommunityI18n.resolve(preference, navigator.languages || [navigator.language]);
  }
  function day(value) {
    if (!value) return tx("por confirmar", "unconfirmed");
    return new Intl.DateTimeFormat(language === "en" ? "en-GB" : "pt-PT", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value + "T12:00:00Z"));
  }
  function labels() {
    language = resolveLanguage(); dialog.lang = language;
    const texts = {
      "library-eyebrow": tx("ESCOLHE A TUA PRÓXIMA COLEÇÃO", "CHOOSE YOUR NEXT COLLECTION"),
      "library-title": tx("Biblioteca de coleções", "Collection library"),
      "library-open": tx("Biblioteca de coleções", "Collection library"),
      "library-from-cols": tx("Explorar outras coleções", "Explore other collections"),
      "library-close": tx("Fechar", "Close"),
      "library-intro": tx("Descobre coleções e escolhe quais queres acompanhar. Só entram nos teus álbuns depois de confirmares.", "Discover collections and choose which ones to follow. They enter your albums only after you confirm."),
      "library-query-label": tx("Procurar uma coleção", "Find a collection"),
      "library-status-label": tx("Mostrar", "Show"),
      "library-note": tx("Um lançamento pode aparecer antes de termos a lista exata de códigos. Nesse caso, podes consultar a fonte e esperar pela coleção pronta.", "A release may appear before its exact checklist is ready. You can visit the source and wait for the album to be ready."),
      "library-my-albums": tx("Ver os meus álbuns", "View my albums"),
      "library-snapshot": tx("Informação guardada nesta versão da app.", "Information saved in this version of the app.")
    };
    for (const [id, text] of Object.entries(texts)) byId(id).textContent = text;
    byId("library-query").placeholder = tx("Título, editora, época ou edição", "Title, publisher, season or edition");
    const options = {
      all: tx("Todas as coleções", "All collections"), available: tx("Álbuns disponíveis", "Available albums"),
      announced: tx("Anunciadas", "Announced"), released: tx("Lançadas", "Released"),
      checklist_pending: tx("À espera da lista de códigos", "Awaiting checklist")
    };
    for (const option of byId("library-status").querySelectorAll("option")) option.textContent = options[option.value] || option.value;
    byId("library-my-albums").disabled = viewing();
    for (const id of ["library-open", "library-from-cols"]) byId(id).lang = language;
  }
  function snapshot() {
    // A corrupt registry cannot be treated as an empty list of installed albums.
    const installedCatalogues = Catalogues.registry(localStorage.getItem(CATALOGUE_KEY));
    const result = CatalogueLibraryModel.build(CATALOGUE_LIBRARY_CONTENT, { catalogues: Catalogues, builtIns: BUILT_IN, installedCatalogues, previousEntries });
    if (!result.ok) throw new Error("directory unavailable");
    previousEntries = result.entries;
    return result.entries;
  }
  function problem() {
    byId("library-list").replaceChildren(); byId("library-count").textContent = "";
    tell(tx("Não foi possível verificar a biblioteca e os álbuns guardados. Nenhum álbum foi adicionado. Fecha esta janela e volta a tentar; conserva os dados atuais.", "The library and your saved albums could not be checked. No album was added. Close this window and try again; keep your current data."));
  }
  function button(text, callback, primary = false) {
    const node = element("button", "library-button" + (primary ? " primary" : ""), text);
    node.type = "button"; node.addEventListener("click", callback); return node;
  }
  function sourceLink(text, url) {
    // Only URLs from the validated model reach this function. No fetch occurs.
    const link = element("a", "library-button", text);
    link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; return link;
  }
  function currentEntry(id) {
    try { return snapshot().find((entry) => entry.id === id); }
    catch (_) { problem(); return null; }
  }
  function showMyAlbums() {
    if (viewing()) return;
    returnFocus = false; dialog.close(); byId("colbtn").click();
  }
  function openAlbum(id) {
    if (viewing()) return;
    const entry = currentEntry(id);
    if (!entry || !["open_builtin", "already_added"].includes(entry.action.kind)) { render(); return; }
    returnFocus = false; dialog.close();
    openCollection(entry.action.collectionId);
  }
  function reviewAlbum(id) {
    if (viewing()) return;
    const entry = currentEntry(id);
    if (!entry || entry.action.kind !== "review_import" || !entry.definition) { render(); return; }
    // Opening this review does not write registry, selection, holdings or photos.
    showMyAlbums(); byId("catimport").open = true;
    reviewCatalogueDefinition(entry.definition, { language });
    byId("catreview").scrollIntoView({ block: "nearest" });
    byId("catconfirm")?.focus({ preventScroll: true });
  }
  function card(entry) {
    const text = CatalogueLibraryModel.labels(entry, language), kind = entry.action.kind;
    const included = kind === "open_builtin" ? BUILT_IN.find((album) => album.id === entry.action.collectionId) : null;
    const result = element("article", "library-card"); result.dataset.libraryEntry = entry.id;
    const badges = element("div", "library-badges");
    if (kind === "open_builtin") badges.append(element("span", "library-badge included", tx("Já incluído na app", "Already included in the app")));
    else if (kind === "already_added") badges.append(element("span", "library-badge included", tx("Nos meus álbuns", "In my albums")));
    badges.append(element("span", "library-badge", text.release));
    const meta = element("dl", "library-meta");
    for (const [label, value] of [[tx("Edição", "Edition"), text.edition], [tx("Mercado", "Market"), text.market], [tx("Lançamento", "Release date"), text.date], [tx("Lista de códigos", "Checklist"), text.checklist]]) {
      meta.append(element("dt", "", label), element("dd", "", value));
    }
    const details = element("details", "library-details");
    details.append(element("summary", "", tx("Ver detalhes e fontes", "View details and sources")));
    const totals = tx("Base: ", "Base: ") + (entry.checklist.baseTotal === null ? tx("por confirmar", "unconfirmed") : entry.checklist.baseTotal) +
      tx(" · Opcionais: ", " · Optional: ") + (entry.checklist.optionalTotal === null ? tx("por confirmar", "unconfirmed") : entry.checklist.optionalTotal);
    details.append(element("p", "", totals), element("p", "", tx("Imagens: ", "Images: ") + text.images + (included ? tx(". As imagens que já tens neste álbum mantêm-se como estão.", ". Existing images in this album stay as they are.") : "")));
    if (entry.revision !== null) details.append(element("p", "", tx("Revisão do catálogo: ", "Catalogue revision: ") + entry.revision));
    details.append(element("p", "", tx("Fonte: ", "Source: ") + entry.source.label + tx(" · Consultada em ", " · Checked on ") + day(entry.source.checkedOn)));
    if (text.note) details.append(element("p", "", text.note));
    const evidence = element("div", "library-actions");
    if (entry.source.url) evidence.append(sourceLink(tx("Consultar fonte", "Visit source"), entry.source.url));
    if (entry.checklist.sourceURL && entry.checklist.sourceURL !== entry.source.url) evidence.append(sourceLink(tx("Fonte da lista de códigos", "Checklist source"), entry.checklist.sourceURL));
    if (evidence.children.length) details.append(evidence);
    result.append(badges, element("h3", "", entry.title), element("p", "library-publisher", entry.publisher + " · " + entry.season), meta, details);
    if (included) result.append(element("p", "library-next", included.total + tx(" códigos no álbum já incluído.", " codes in the included album.")));
    const actions = element("div", "library-actions");
    let action = null;
    if (kind === "open_builtin" || kind === "already_added") action = button(tx("Abrir o álbum", "Open album"), () => openAlbum(entry.id), true);
    else if (kind === "review_import") action = button(entry.action.importAction === "update" ? tx("Rever atualização", "Review update") : tx("Adicionar aos meus álbuns", "Add to my albums"), () => reviewAlbum(entry.id), true);
    if (action) {
      action.disabled = viewing(); action.dataset.libraryAction = kind; actions.append(action); result.append(actions);
      if (kind === "review_import") result.append(element("p", "library-next", tx("Primeiro revês a edição e os códigos. Adicionas só depois de confirmar.", "Review the edition and codes first. It is added only after you confirm.")));
    } else result.append(element("p", "library-next", text.reason || tx("À espera de um catálogo completo e confirmado.", "Waiting for a complete, checked catalogue.")));
    return result;
  }
  function render() {
    labels();
    if (!dialog.open) return;
    try {
      const entries = snapshot(), visible = CatalogueLibraryModel.filter(entries, { query: byId("library-query").value, status: byId("library-status").value || "all" });
      byId("library-list").replaceChildren(...visible.map(card));
      if (!visible.length) byId("library-list").append(element("p", "library-empty", tx("Não há coleções nesta seleção. Experimenta outra pesquisa ou mostra todas.", "No collections match this selection. Try another search or show all collections.")));
      byId("library-count").textContent = visible.length + (visible.length === 1 ? tx(" coleção nesta lista", " collection in this list") : tx(" coleções nesta lista", " collections in this list"));
      byId("library-checked").textContent = tx("Lista atualizada em ", "List updated on ") + day(CATALOGUE_LIBRARY_CONTENT.updatedOn);
      tell(viewing() ? tx("Estás a consultar um álbum partilhado. Volta ao teu álbum para escolher outra coleção.", "You are viewing a shared album. Return to your own album to choose another collection.") : "");
    } catch (_) { problem(); }
  }
  function open(event) {
    opener = event.currentTarget; returnFocus = true;
    if (byId("cols").open) { clearCatalogueReview(); byId("cols").close(); }
    if (byId("community").open) byId("community").close();
    dialog.showModal(); document.body.classList.add("library-is-open"); dialog.scrollTop = 0;
    render(); byId("library-close").focus({ preventScroll: true });
  }
  try {
    labels();
    byId("library-open").addEventListener("click", open);
    byId("library-from-cols").addEventListener("click", open);
    byId("library-close").addEventListener("click", () => dialog.close());
    byId("library-my-albums").addEventListener("click", showMyAlbums);
    byId("library-query").addEventListener("input", render);
    byId("library-status").addEventListener("change", render);
    dialog.addEventListener("close", () => {
      document.body.classList.remove("library-is-open");
      if (returnFocus) (opener?.id === "library-from-cols" ? byId("colbtn") : opener)?.focus({ preventScroll: true });
      returnFocus = true;
    });
    document.addEventListener("collectibles-language-change", (event) => {
      sessionLanguage = ["pt", "en"].includes(event.detail?.language) ? event.detail.language : null;
      render();
    });
    addEventListener("languagechange", render);
    addEventListener("storage", (event) => {
      if (event.key === "collectibles.language.v1") sessionLanguage = null;
      if (["collectibles.language.v1", CATALOGUE_KEY, OWN_KEY].includes(event.key)) render();
    });
  } catch (_) {
    byId("library-open").disabled = true;
    byId("library-open").textContent = tx("Biblioteca indisponível nesta versão", "Library unavailable in this version");
    byId("library-from-cols").hidden = true;
  }
})();
