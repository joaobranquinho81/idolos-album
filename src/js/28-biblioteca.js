// The library of collections, separate from the collector's saved albums.
// A short list travels inside the page and always works. The rest of the directory and every complete list are small
// files beside the page, read only when they are needed. Browsing never writes. Adding opens the existing reviewed installer.
const CATALOGUE_LIBRARY_CONTENT = {/*BIBLIOTECA*/};
(function catalogueLibraryView() {
  "use strict";
  const byId = (id) => document.getElementById(id), dialog = byId("library");
  if (!dialog || typeof CatalogueLibraryModel === "undefined" || typeof CommunityI18n === "undefined") return;
  let language = "pt", sessionLanguage = null, opener = null, returnFocus = true, previousEntries = [];
  const SHOWN = 24, WAIT_MS = 8000;                                         // cards at a time; the longest wait for one file
  let limit = SHOWN, pages = [], directoryState = "idle", asked = 0;        // idle, loading, whole, partial
  const built = new Map(), openDetails = new Set(), problems = new Map();
  let country = "all", year = "all", onlyReady = false;                     // what the person chose to see; kept while the page is open, never saved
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
    return CommunityI18n.resolve(preference, phoneLanguages());
  }
  function day(value) {
    if (!value) return tx("por confirmar", "unconfirmed");
    return new Intl.DateTimeFormat(language === "en" ? "en-GB" : "pt-PT", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value + "T12:00:00Z"));
  }
  function labels() {
    language = resolveLanguage(); dialog.lang = language;
    const texts = {
      "library-title": tx("Biblioteca de coleções", "Collection library"),
      "library-open": tx("Nova coleção", "New collection"),
      "library-from-cols": tx("Explorar outras coleções", "Explore other collections"),
      "library-close": tx("Fechar", "Close"),
      "library-intro": tx("Escolhe o país e o ano. Uma coleção só entra na tua estante depois de confirmares.", "Choose a country and a year. A collection enters your shelf only after you confirm."),
      "library-query-label": tx("Procurar uma coleção por título ou editora", "Find a collection by title or publisher"),
      "library-country-label": tx("País", "Country"), "library-year-label": tx("Ano", "Year"), "library-ready": tx("Só as prontas", "Ready only"),
      "library-note": tx("Uma coleção pode aparecer antes de termos todos os códigos impressos. Podes juntá-la assim que a coleção principal estiver confirmada; os extras entram depois, sem mexer no que já tens.", "A collection may appear before we have every printed code. You can add it as soon as its main collection is confirmed; extras come later and change nothing you have."),
      "library-more": tx("Mostrar mais", "Show more"),
      "library-my-albums": tx("Ver os meus álbuns", "View my albums"),
      "library-snapshot": tx("Consultar não muda nada nos teus álbuns.", "Browsing changes nothing in your albums.")
    };
    for (const [id, text] of Object.entries(texts)) byId(id).textContent = text;
    byId("library-query").placeholder = tx("Procurar…", "Search…");
    byId("library-ready").setAttribute("aria-pressed", String(onlyReady));
    byId("library-my-albums").disabled = viewing();
    for (const id of ["library-open", "library-from-cols"]) byId(id).lang = language;
  }
  // One small file of this app, or an error: never a page, never endless waiting.
  async function readFile(address) {
    const stop = new AbortController(); let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => { stop.abort(); no(new Error("late")); }, WAIT_MS); });
    try {
      return await Promise.race([late, fetch(address, { signal: stop.signal }).then((answer) => {
        if (!answer.ok || !/json/i.test(answer.headers.get("Content-Type") || "")) throw new Error("no file");
        return answer.json();
      })]);
    } finally { clearTimeout(timer); }
  }
  // The pages of the directory. A page that fails leaves the others, and the list inside the app, as they are.
  async function readDirectory() {
    if (directoryState === "loading" || directoryState === "whole") return;
    directoryState = "loading";
    try {
      const index = await readFile("diretorio/indice.json"), names = index?.schemaVersion === 1 && Array.isArray(index.pages) ? index.pages : null;
      if (!names || names.length > 100 || !names.every((name) => /^pagina-\d{1,3}-[a-f0-9]{12}\.json$/.test(name))) throw new Error("no index");
      const read = await Promise.all(names.map((name) => readFile("diretorio/" + name).catch(() => null)));
      pages = read.filter((page, i) => page && buildPage(page, "")?.ok);
      directoryState = pages.length === names.length ? "whole" : "partial";
    } catch (_) { directoryState = "partial"; }
    if (dialog.open) render();
  }
  function buildPage(content, saved, options = {}) {
    const ready = built.get(content);
    if (ready && ready.saved === saved) return ready.result;
    const result = CatalogueLibraryModel.build(content, { catalogues: Catalogues, builtIns: BUILT_IN, installedCatalogues: Catalogues.registry(saved || null), ...options });
    built.set(content, { saved, result });
    return result;
  }
  function snapshot() {
    // A corrupt registry cannot be treated as an empty list of installed albums.
    const saved = localStorage.getItem(CATALOGUE_KEY) || "";
    const own = buildPage(CATALOGUE_LIBRARY_CONTENT, saved, { previousEntries });
    if (!own.ok) throw new Error("directory unavailable");
    previousEntries = own.entries;
    return CatalogueLibraryModel.merge([own.entries, ...pages.map((page) => buildPage(page, saved).entries)]);
  }
  function problem() {
    byId("library-list").replaceChildren(); byId("library-count").textContent = ""; byId("library-more").hidden = true;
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
  async function reviewAlbum(id, pressed) {
    if (viewing()) return;
    const entry = currentEntry(id);
    if (!entry || entry.action.kind !== "review_import") { render(); return; }
    let definition = entry.definition;
    if (entry.reference) {
      const turn = ++asked;                                                 // closing the window or another tap makes this one old
      problems.delete(id); pressed.disabled = true; pressed.textContent = tx("A abrir a lista…", "Opening the list…");
      try { definition = CatalogueLibraryModel.matches(entry, await readFile(entry.reference.file), Catalogues).definition; } catch (_) { definition = null; }
      if (turn !== asked || !dialog.open) return;
      const now = currentEntry(id);                                         // another tab may have added it meanwhile
      if (!now) return;
      if (!definition) problems.set(id, true);
      if (!definition || now.action.kind !== "review_import" || now.revision !== entry.revision) { render(); return; }
    }
    if (!definition) { render(); return; }
    // Opening this review does not write registry, selection, holdings or photos.
    showMyAlbums();
    reviewCatalogueDefinition(definition, { language, back: () => reopen(id) });
    byId("catreview").scrollIntoView({ block: "nearest" });
    byId("catconfirm")?.focus({ preventScroll: true });
  }
  // How many codes, in the same place on every card.
  function size(entry, included) {
    const { baseTotal: base, optionalTotal: optional } = entry.checklist;
    if (included) return included.total + tx(" códigos", " codes");
    if (entry.checklist.status === "ready") return base + optional + tx(" códigos", " codes") + (optional ? tx(" · " + optional + " opcionais", " · " + optional + " optional") : "");
    return base === null ? tx("Número de códigos por confirmar", "Number of codes unconfirmed") : base + tx(" indicados pela editora", " stated by the publisher");
  }
  const countryName = (code) => code === "PT" ? "Portugal" : code === "GB" ? tx("Reino Unido", "United Kingdom") : "";
  const yearName = (value) => value === null ? tx("Sem ano indicado", "No year stated") : String(value);
  // One choice among a few, always in sight: the chosen one is pressed.
  function chip(text, pressed, data, value, callback) {
    const node = button(text, callback); node.className = "library-chip";
    node.dataset[data] = value; node.setAttribute("aria-pressed", String(pressed)); return node;
  }
  function drawChoices(years) {
    // The choices are drawn again each time: whoever is on one with the keyboard stays on it.
    const held = document.activeElement?.dataset || {}, at = held.libraryCountry ? ["libraryCountry", held.libraryCountry] : held.libraryYear ? ["libraryYear", held.libraryYear] : null;
    byId("library-countries").replaceChildren(...["all", "PT", "GB"].map((code) => chip(code === "all" ? tx("Todos", "All") : countryName(code), country === code, "libraryCountry", code, () => { country = code; choose(); })));
    byId("library-years").replaceChildren(chip(tx("Todos", "All"), year === "all", "libraryYear", "all", () => { year = "all"; choose(); }),
      ...years.map((value) => { const key = value === null ? "none" : value; return chip(yearName(value), year === key, "libraryYear", String(key), () => { year = key; choose(); }); }));
    if (at) [...byId(at[0] === "libraryCountry" ? "library-countries" : "library-years").children].find((node) => node.dataset[at[0]] === at[1])?.focus({ preventScroll: true });
    // The chosen year stays in sight: only the row of years moves, never the window.
    const rail = byId("library-years"), on = [...rail.children].find((node) => node.getAttribute("aria-pressed") === "true");
    if (on?.getBoundingClientRect) { const a = on.getBoundingClientRect(), b = rail.getBoundingClientRect(); if (a.left < b.left || a.right > b.right - 24) rail.scrollLeft += a.left - b.left - 8; }
  }
  function yearTitle(value, total) {
    const title = element("h3", "library-year", yearName(value)); title.dataset.libraryYearTitle = value === null ? "none" : String(value);
    title.append(element("span", "", total + (total === 1 ? tx(" coleção", " collection") : tx(" coleções", " collections")))); return title;
  }
  const kindOf = (entry) => entry.format === "stickers" ? tx("Cromos", "Stickers") : entry.format === "cards" ? tx("Cartas", "Cards") : "";
  // Copies made with pictures show one on every card; the others show none, so that all cards look alike.
  function cover(entry) {
    const file = CATALOGUE_PICTURES.covers[entry.id], box = element("div", "library-cover");
    const drawn = element("span", "library-cover-drawn", entry.publisher + " " + entry.season); drawn.setAttribute("aria-hidden", "true");
    box.append(drawn);
    if (file) {
      const image = element("img"); image.alt = ""; image.loading = "lazy"; image.decoding = "async";
      image.addEventListener("error", () => { image.hidden = true; drawn.hidden = false; });
      drawn.hidden = true; image.src = "assets/capas/" + file; box.append(image);
    }
    return box;
  }
  function card(entry) {
    const text = CatalogueLibraryModel.labels(entry, language), kind = entry.action.kind, level = CatalogueLibraryModel.readiness(entry);
    const included = kind === "open_builtin" ? BUILT_IN.find((album) => album.id === entry.action.collectionId) : null;
    const result = element("article", "library-card" + (CATALOGUE_PICTURES.covers ? " with-cover" : "")); result.dataset.libraryEntry = entry.id;
    const badges = element("div", "library-badges"), badge = (words, extra = "") => badges.append(element("span", "library-badge" + extra, words));
    badge(text.readiness, level === "discovered" ? "" : " included");
    if (kind === "open_builtin") badge(tx("Já incluído na app", "Already included in the app")); else if (kind === "already_added") badge(tx("Nos meus álbuns", "In my albums"));
    if (CATALOGUE_PICTURES.albums?.[entry.builtInId || entry.reference?.id || entry.definition?.id]) badge(tx("Com fotografias", "With photographs"));
    if (entry.release.status === "announced") badge(text.release);
    const details = element("details", "library-details"), meta = element("dl", "library-meta");
    details.open = openDetails.has(entry.id);
    details.addEventListener("toggle", () => { if (details.open) openDetails.add(entry.id); else openDetails.delete(entry.id); });
    for (const [label, value] of [[tx("Edição", "Edition"), text.edition], [tx("Mercado", "Market"), text.market], [tx("Lançamento", "Release date"), text.release + " · " + text.date], [tx("Lista de códigos", "Checklist"), included ? tx("Lista pronta", "Checklist ready") : text.checklist]]) {
      meta.append(element("dt", "", label), element("dd", "", value));
    }
    details.append(element("summary", "", tx("Ver detalhes e fontes", "View details and sources")), meta);
    if (!included) {
      const count = (n) => n === null ? tx("por confirmar", "unconfirmed") : n;
      if (text.evidence) details.append(element("p", "", tx("Confirmada por: ", "Confirmed by: ") + text.evidence));
      if (text.waiting) details.append(element("p", "library-waiting", tx("Ainda por confirmar: ", "Still unconfirmed: ") + text.waiting));
      details.append(element("p", "", "Base: " + count(entry.checklist.baseTotal) + tx(" · Opcionais: ", " · Optional: ") + count(entry.checklist.optionalTotal)));
    } else details.append(element("p", "", tx("As imagens que já tens neste álbum mantêm-se como estão.", "Existing images in this album stay as they are.")));
    if (entry.revision !== null) details.append(element("p", "", tx("Revisão do catálogo: ", "Catalogue revision: ") + entry.revision));
    details.append(element("p", "", tx("Fonte: ", "Source: ") + entry.source.label + tx(" · Consultada em ", " · Checked on ") + day(entry.source.checkedOn)));
    if (text.note) details.append(element("p", "", text.note));
    const evidence = element("div", "library-actions");
    if (entry.source.url) evidence.append(sourceLink(tx("Consultar fonte", "Visit source"), entry.source.url));
    if (ALBUM_FACTS.list?.[entry.id]) evidence.append(sourceLink(tx("Lista oficial (PDF)", "Official list (PDF)"), ALBUM_FACTS.list[entry.id]));
    if (entry.checklist.sourceURL && entry.checklist.sourceURL !== entry.source.url) evidence.append(sourceLink(tx("Fonte da lista de códigos", "Checklist source"), entry.checklist.sourceURL));
    if (evidence.children.length) details.append(evidence);
    if (CATALOGUE_PICTURES.covers) result.append(cover(entry));
    result.append(element("h4", "", entry.title), element("p", "library-publisher", [...entry.countries.map(countryName), entry.publisher, entry.season === "por confirmar" ? tx("época por confirmar", "season unconfirmed") : entry.season, kindOf(entry)].filter(Boolean).join(" · ")), element("p", "library-size", size(entry, included)), badges, details);
    if (entry.action.reason === "import_conflict") result.append(element("p", "library-next", text.reason));
    if (problems.has(entry.id)) {
      const failed = element("p", "library-next library-problem", tx("Não consegui abrir a lista desta coleção. Nada foi alterado. Verifica a ligação e toca outra vez.", "This collection's list could not be opened. Nothing was changed. Check your connection and tap again."));
      failed.setAttribute("role", "status"); result.append(failed);
    }
    const actions = element("div", "library-actions"), open = kind === "open_builtin" || kind === "already_added";
    const action = open ? button(tx("Abrir o álbum", "Open album"), () => openAlbum(entry.id), true) :
      kind === "review_import" ? button(entry.action.importAction === "update" ? tx("Rever atualização", "Review update") : tx("Adicionar aos meus álbuns", "Add to my albums"), () => reviewAlbum(entry.id, action), true) :
      button(entry.action.reason === "import_conflict" ? tx("Precisa de revisão", "Needs review") : tx("À espera da lista principal", "Waiting for the main list"), () => {});
    action.disabled = viewing() || kind === "unavailable";
    if (kind !== "unavailable") action.dataset.libraryAction = kind;
    actions.append(action); result.append(actions);
    return result;
  }
  function render() {
    labels();
    if (!dialog.open) return;
    try {
      // The country decides which years exist: a chosen year goes back to all only when that country has nothing in it.
      // The search and "ready only" narrow the list under the chosen year; they never take the year away.
      const inCountry = CatalogueLibraryModel.filter(snapshot(), { country }), years = CatalogueLibraryModel.years(inCountry);
      if (year !== "all" && !years.includes(year === "none" ? null : year)) year = "all";
      const wanted = year === "none" ? null : year, within = CatalogueLibraryModel.filter(inCountry, { query: byId("library-query").value, status: onlyReady ? "available" : "all" });
      const visible = CatalogueLibraryModel.byYear(year === "all" ? within : within.filter((entry) => CatalogueLibraryModel.yearOf(entry) === wanted)), totals = new Map(), drawn = [];
      for (const entry of visible) { const of = CatalogueLibraryModel.yearOf(entry); totals.set(of, (totals.get(of) || 0) + 1); }
      let last;
      for (const entry of visible.slice(0, limit)) {
        const of = CatalogueLibraryModel.yearOf(entry);
        if (of !== last) { drawn.push(yearTitle(of, totals.get(of))); last = of; }
        drawn.push(card(entry));
      }
      drawChoices(years); byId("library-list").replaceChildren(...drawn);
      if (!visible.length) byId("library-list").append(element("p", "library-empty", tx("Não há coleções nesta seleção. Experimenta outra pesquisa, outro país ou outro ano.", "No collections match this selection. Try another search, country or year.")));
      byId("library-more").hidden = visible.length <= limit;
      byId("library-count").textContent = visible.length + (visible.length === 1 ? tx(" coleção nesta lista", " collection in this list") : tx(" coleções nesta lista", " collections in this list"));
      byId("library-checked").textContent = tx("Lista atualizada em ", "List updated on ") + day([CATALOGUE_LIBRARY_CONTENT, ...pages].map((page) => page.updatedOn).sort().at(-1));
      tell(viewing() ? tx("Estás a consultar um álbum partilhado. Volta ao teu álbum para escolher outra coleção.", "You are viewing a shared album. Return to your own album to choose another collection.") :
        directoryState === "partial" ? tx("Só consigo mostrar uma parte da biblioteca. Os teus álbuns estão iguais. Fecha e volta a abrir quando tiveres ligação.", "Only part of the library can be shown. Your albums are unchanged. Close and open it again once you are online.") : "");
    } catch (_) { problem(); }
  }
  function choose() { limit = SHOWN; render(); }
  function more() {
    const first = limit; limit += SHOWN; render();
    [...byId("library-list").children].filter((child) => child.dataset.libraryEntry)[first]?.querySelector("summary")?.focus({ preventScroll: true });
  }
  // "Not now" on the review comes back to the same card.
  function reopen(id) {
    opener = byId("library-open"); returnFocus = true;
    dialog.showModal(); document.body.classList.add("library-is-open"); render();
    const card = [...byId("library-list").children].find((x) => x.dataset.libraryEntry === id);
    card?.scrollIntoView({ block: "center" }); (card?.querySelector("[data-library-action]") || byId("library-close")).focus({ preventScroll: true });
  }
  function open(event) {
    opener = event.currentTarget; returnFocus = true;
    if (byId("cols").open) { clearCatalogueReview(); byId("cols").close(); }
    if (byId("community").open) byId("community").close();
    dialog.showModal(); document.body.classList.add("library-is-open"); dialog.scrollTop = 0;
    limit = SHOWN; problems.clear(); render(); readDirectory(); byId("library-close").focus({ preventScroll: true });
  }
  try {
    labels();
    byId("library-open").addEventListener("click", open);
    byId("library-from-cols").addEventListener("click", open);
    byId("library-close").addEventListener("click", () => dialog.close());
    byId("library-my-albums").addEventListener("click", showMyAlbums);
    byId("library-query").addEventListener("input", choose);
    byId("library-more").addEventListener("click", more);
    byId("library-ready").addEventListener("click", () => { onlyReady = !onlyReady; choose(); });
    dialog.addEventListener("close", () => {
      document.body.classList.remove("library-is-open"); asked++;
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
