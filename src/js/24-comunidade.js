// Community browsing has no access to album quantities, logs or personal photos.
// Only an explicit bookmark action writes the separate saved-event key.
const COMMUNITY_CONTENT = {/*COMUNIDADE*/};
const INFORMATION_INSIDE = {/*INFORMACAO*/};   // the news of this version; a newer reviewed file can take its place
(function communityView() {
  "use strict";
  const dialog = document.getElementById("community");
  if (!dialog || typeof CommunityModel === "undefined" || typeof CommunityI18n === "undefined") return;
  const byId = (id) => document.getElementById(id);
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const SAVED_KEY = "collectibles.community.saved.v1";
  const LANGUAGE_KEY = "collectibles.language.v1";
  function readLanguagePreference() {
    try { const saved = localStorage.getItem(LANGUAGE_KEY); return ["pt", "en"].includes(saved) ? saved : "auto"; }
    catch (_) { return "auto"; }
  }
  let preference = readLanguagePreference();
  let language = CommunityI18n.resolve(preference, phoneLanguages());
  const tx = (pt, en) => language === "en" ? en : pt;
  const locale = () => language === "en" ? "en-GB" : "pt-PT";
  const contentText = (record, key) => language === "en" && record[key + "_en"] ? record[key + "_en"] : record[key];
  let savedIds = [], country = "all", opener = null, savedReadable = true, restoreFocus = true;
  const INFORMATION_KEY = "collectibles.information.v1", INFORMATION_LIMIT = 400000, INFORMATION_WAIT = 6000;
  let news = { revision: 0, checkedOn: INFORMATION_INSIDE.last_successful_source_check, events: [], collections: [] }, newsState = "saved", market = "all";
  const day = (value) => new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value + "T12:00:00Z"));
  const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  // ---- News: what came with the app, or the last good file. Nothing here reads or writes an album. ----
  const utcDay = (ms) => new Date(ms).toISOString().slice(0, 10);
  const acceptNews = (raw) => {
    const got = InformationFeed.read(raw, { revision: news.revision, today: utcDay(Date.now() + 864e5) });
    if (got) news = got;
    return !!got;
  };
  acceptNews(INFORMATION_INSIDE);
  try { const kept = localStorage.getItem(INFORMATION_KEY); if (kept) acceptNews(JSON.parse(kept)); } catch (_) { /* the copy inside the app stays */ }
  async function refreshNews() {
    if (newsState === "asking") return;
    newsState = "asking"; connectionLabel();
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), INFORMATION_WAIT);
    let good = false;
    try {
      const r = await fetch("feeds/uk-pt.json", { cache: "no-cache", credentials: "omit", signal: stop.signal });
      const body = r.ok ? await r.text() : "";
      if (body && body.length <= INFORMATION_LIMIT && acceptNews(JSON.parse(body))) {
        good = true;
        try { localStorage.setItem(INFORMATION_KEY, body); } catch (_) { /* no space: it is asked again next time */ }
      }
    } catch (_) { /* no network, too slow or not the right file */ }
    clearTimeout(timer); newsState = good ? "fresh" : "saved";
    if (good) { const at = dialog.scrollTop; if (!dialog.querySelector(".community-share:not([hidden])")) { renderEvents(); renderReleases(); } dialog.scrollTop = at; }
    connectionLabel();
  }
  const tell = (message) => { byId("community-message").textContent = message; byId("community-message").hidden = !message; };
  const button = (text, onClick, className = "") => {
    const b = element("button", "community-button" + (className ? " " + className : ""), text);
    b.type = "button"; b.addEventListener("click", onClick); return b;
  };
  const link = (text, url, className = "") => {
    const safe = CommunityModel.safeSourceURL(url);
    if (!safe) return null;
    const a = element("a", "community-button" + (className ? " " + className : ""), text);
    a.href = safe; a.target = "_blank"; a.rel = "noopener noreferrer"; return a;
  };
  function readSaved() {
    savedReadable = true;
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      if (raw === null) { savedIds = []; return; }
      if (raw.length > 100000) throw new Error("saved-event size");
      const value = JSON.parse(raw);
      if (!Array.isArray(value) || value.length > 1000 || value.some((id) => typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(id))) throw new Error("saved-event format");
      savedIds = [...new Set(value)];
    } catch (error) {
      savedIds = []; savedReadable = false;
      tell(tx("Não foi possível ler os encontros guardados neste navegador. Podes consultar e partilhar a informação.", "Your saved events could not be read in this browser. You can still browse and share the information."));
    }
  }
  function toggleSaved(event) {
    if (!savedReadable) { tell(tx("Os favoritos não estão disponíveis neste navegador. Podes guardar a data no calendário.", "Saved events are unavailable in this browser. You can download the date for your calendar.")); return; }
    // Re-read only this key so another open tab's latest favourites are retained.
    readSaved(); if (!savedReadable) return;
    const removing = savedIds.includes(event.id);
    const next = removing ? savedIds.filter((id) => id !== event.id) : [...savedIds, event.id];
    if (next.length > 1000) { tell(tx("Já tens muitos encontros guardados. Retira um favorito antes de juntar outro.", "You have too many saved events. Remove one before saving another.")); return; }
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); }
    catch (error) { tell(tx("Este navegador não conseguiu guardar o encontro. Pode estar sem espaço. Podes descarregar a data para o calendário.", "This browser could not save the event. It may be out of space. You can download the date for your calendar.")); return; }
    savedIds = next;
    renderEvents();
    const focus = [...dialog.querySelectorAll("[data-community-save]")].find((b) => b.dataset.communitySave === event.id) || byId("community-saved");
    focus.focus({ preventScroll: true });
    tell(removing ? tx("Encontro retirado dos teus guardados.", "Event removed from your saved list.") : tx("Encontro guardado neste navegador. Não confirma presença.", "Event saved in this browser. This does not confirm attendance."));
  }
  function exportCalendar(event) {
    try {
      const contents = CommunityModel.calendar(event, language);
      if (!contents) throw new Error("calendar unavailable");
      const blob = new Blob([contents], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob), a = element("a");
      a.href = url; a.download = event.id + ".ics"; a.hidden = true;
      dialog.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      tell(tx("Ficheiro de calendário preparado. Guarda apenas a data, sem horário nem reserva. Confirma os detalhes com o organizador.", "Calendar file prepared. It saves the date without opening times or a booking. Check the details with the organiser."));
    } catch (error) { tell(tx("Não foi possível preparar o ficheiro. Abre a informação oficial para confirmar a data.", "The file could not be prepared. Open the official information to check the date.")); }
  }
  function sharePanel(event) {
    const panel = element("div", "community-share"), text = CommunityModel.shareText(event, language);
    const label = element("label", "", tx("Mensagem para partilhar", "Message to share"));
    const input = element("textarea"); input.id = "community-share-" + event.id; input.readOnly = true; input.value = text;
    label.htmlFor = input.id;
    const actions = element("div", "community-share-actions");
    actions.append(button(tx("Copiar texto", "Copy text"), async () => {
      try {
        if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
        await navigator.clipboard.writeText(text); tell(tx("Texto copiado. Escolhe onde o queres enviar.", "Text copied. Choose where to send it."));
      } catch (error) { input.focus(); input.select(); tell(tx("Selecionámos o texto. Usa Copiar no teu dispositivo e escolhe onde o queres enviar.", "The text is selected. Use Copy on your device and choose where to send it.")); }
    }));
    const wa = link(tx("Abrir WhatsApp", "Open WhatsApp"), "https://wa.me/?text=" + encodeURIComponent(text));
    if (wa) actions.append(wa);
    if (typeof navigator.share === "function") actions.append(button(tx("Outras aplicações", "Other apps"), async () => {
      try { await navigator.share({ title: event.title, text }); tell(tx("A partilha foi fechada.", "The sharing window was closed.")); }
      catch (error) { if (error?.name === "AbortError") tell(tx("A partilha foi fechada.", "The sharing window was closed.")); else tell(tx("Podes copiar o texto e enviá-lo na aplicação que preferires.", "You can copy the text and send it in your preferred app.")); }
    }));
    panel.append(label, input, actions, element("p", "community-evidence", tx("Escolhes o destinatário e confirmas o envio. A mensagem contém apenas informação pública do encontro.", "You choose the recipient and confirm sending. The message contains only public event information.")));
    return panel;
  }
  function eventCard(event) {
    const card = element("article", "community-event"); card.dataset.communityEvent = event.id;
    const head = element("div", "community-event-head"), date = element("div", "community-date"); date.setAttribute("aria-hidden", "true");
    const d = new Date(event.startDate + "T12:00:00Z");
    date.append(element("span", "", new Intl.DateTimeFormat(locale(), { month: "short", timeZone: "UTC" }).format(d)), element("b", "", String(d.getUTCDate())), element("small", "", String(d.getUTCFullYear())));
    const title = element("div", "community-event-title");
    title.append(element("span", "community-country-label", event.city + " · " + (event.countryCode === "GB" ? tx("Reino Unido", "United Kingdom") : "Portugal")), element("h4", "", event.title));
    const saved = savedIds.includes(event.id), save = element("button", "community-save", saved ? tx("Guardado", "Saved") : tx("Guardar", "Save"));
    save.type = "button"; save.dataset.communitySave = event.id; save.setAttribute("aria-pressed", String(saved));
    save.setAttribute("aria-label", (saved ? tx("Retirar dos guardados: ", "Remove saved event: ") : tx("Guardar encontro: ", "Save event: ")) + event.title);
    save.addEventListener("click", () => toggleSaved(event));
    head.append(date, title, save);
    card.append(head, element("p", "community-when", CommunityModel.dateLabel(event, language)), element("p", "community-venue", event.venue), element("p", "community-evidence", tx("Data publicada por ", "Date listed by ") + event.organiser + tx(". Horário por confirmar.", ". Opening times to be confirmed.")), element("p", "community-evidence", tx("Evento de terceiros · fonte consultada em ", "Third-party event · source checked on ") + day(event.capturedOn)));
    const actions = element("div", "community-event-actions");
    const official = link(tx("Informação oficial", "Official information"), event.sourceURL, "primary"); if (official) actions.append(official);
    actions.append(button(tx("Calendário (.ics)", "Calendar (.ics)"), () => exportCalendar(event)));
    let panel = null;
    const share = button(tx("Partilhar", "Share"), () => {
      if (!panel) { panel = sharePanel(event); panel.id = "community-share-panel-" + event.id; panel.hidden = true; card.append(panel); share.setAttribute("aria-controls", panel.id); }
      panel.hidden = !panel.hidden; share.setAttribute("aria-expanded", String(!panel.hidden));
      if (!panel.hidden) panel.querySelector("textarea").focus({ preventScroll: true });
    }); share.setAttribute("aria-expanded", "false"); actions.append(share); card.append(actions); return card;
  }
  function renderEvents() {
    const visible = CommunityModel.filterEvents(news.events, { country, query: byId("community-query").value, savedOnly: byId("community-saved").checked, savedIds, today: today(), includePast: byId("community-past").checked });
    byId("community-event-list").replaceChildren(...visible.map(eventCard));
    if (!visible.length) byId("community-event-list").append(element("p", "community-empty", tx("Não há encontros nesta seleção. Experimenta outro país, retira a pesquisa ou consulta os anteriores.", "No events match this selection. Try another country, clear the search or include past events.")));
    byId("community-result-count").textContent = visible.length + (visible.length === 1 ? tx(" encontro nesta lista", " event in this list") : tx(" encontros nesta lista", " events in this list"));
  }
  function changePage(page) {
    if (!["events", "releases", "updates", "guide"].includes(page)) return;
    for (const b of dialog.querySelectorAll("[data-community-page]")) b.setAttribute("aria-pressed", String(b.dataset.communityPage === page));
    for (const p of dialog.querySelectorAll(".community-page")) p.hidden = p.id !== "community-" + page;
    tell("");
  }
  function close() { dialog.close(); }
  function action(name) {
    if (name === "events") { changePage("events"); byId("community-events-title").scrollIntoView({ block: "start" }); return; }
    if (document.body.classList.contains("viewing")) { tell(tx("Volta ao teu álbum para usar esta ferramenta.", "Return to your own album to use this tool.")); return; }
    restoreFocus = false; close();
    if (name === "albums") { byId("colbtn").click(); return; }
    const panel = byId(name === "backup" ? "history" : "swapper");
    panel.open = true;
    if (name === "mylist") byId("mylist").open = true;
    const focus = byId(name === "backup" ? "fullsave" : "swap");
    panel.scrollIntoView({ block: "start", behavior: "instant" }); focus.focus({ preventScroll: true });
  }
  function releaseDate({ precision, value }) {
    if (precision === "unknown") return tx("Data exata por confirmar", "Exact date to be confirmed");
    if (precision === "day") return new Intl.DateTimeFormat(locale(), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(value + "T12:00:00Z"));
    return precision === "year" ? value : new Intl.DateTimeFormat(locale(), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(value + "-15T12:00:00Z"));
  }
  function releaseCard(c) {
    const s = c.states, card = element("article", "community-event"), states = element("ul", "community-states"); card.dataset.communityRelease = c.id;
    const line = (good, yes, no) => states.append(element("li", good ? "done" : "", good ? yes : no));
    line(s.released, tx("À venda", "On sale"), s.release_announced ? tx("Anunciada", "Announced") : tx("Por confirmar pela editora", "Not confirmed by the publisher"));
    line(s.checklist_complete || s.importable, s.checklist_complete ? tx("Lista confirmada", "Checklist confirmed") : tx("Coleção principal confirmada", "Main collection confirmed"), tx("Lista por confirmar", "Checklist to be confirmed"));
    line(s.images_verified, tx("Imagens autorizadas", "Authorised images"), tx("Sem imagens autorizadas", "No authorised images"));
    if (s.importable) line(true, tx("Podes juntar na biblioteca", "You can add it from the library"), "");
    card.append(element("span", "community-country-label", c.publisher + " · " + c.markets.map((m) => m === "GB" ? tx("Reino Unido", "United Kingdom") : "Portugal").join(" · ")), element("h4", "", c.title),
      element("p", "community-when", releaseDate(c.release)), states, element("p", "community-evidence", contentText(c, "note")), element("p", "community-evidence", tx("Fonte consultada em ", "Source checked on ") + day(c.checked_on)));
    const actions = element("div", "community-event-actions"); actions.append(link(tx("Informação oficial", "Official information"), c.source_url, "primary")); card.append(actions); return card;
  }
  function renderReleases() {
    const order = (c) => c.release.value || "0", visible = InformationFeed.byMarket(news.collections, market).sort((a, b) => order(b).localeCompare(order(a)) || a.title.localeCompare(b.title));
    byId("community-release-list").replaceChildren(...visible.map(releaseCard));
    if (!visible.length) byId("community-release-list").append(element("p", "community-empty", tx("Ainda não há nenhuma coleção nova confirmada pela editora para este país.", "The publishers have not confirmed a new collection for this country yet.")));
    for (const b of dialog.querySelectorAll("[data-release-market]")) b.setAttribute("aria-pressed", String(b.dataset.releaseMarket === market));
  }
  function renderSources() {
    const sources = Array.isArray(COMMUNITY_CONTENT.sources) ? COMMUNITY_CONTENT.sources : [];
    byId("community-source-list").replaceChildren(...sources.flatMap((source) => {
      const official = link(tx("Consultar fonte", "Visit source"), source.url); if (!official) return [];
      const card = element("article", "community-source");
      card.append(element("small", "", contentText(source, "label")), element("h4", "", source.title), element("p", "", contentText(source, "description")), element("small", "", tx("Consultado em ", "Checked on ") + day(source.checkedOn)));
      if (source.checkNote) card.append(element("small", "", contentText(source, "checkNote")));
      card.append(official); return [card];
    }));
  }
  function renderUpdates() {
    const updates = Array.isArray(COMMUNITY_CONTENT.updates) ? COMMUNITY_CONTENT.updates : [];
    byId("community-update-list").replaceChildren(...updates.map((update) => {
      const card = element("article", "community-update"), meta = element("div"), body = element("div");
      meta.append(element("span", "community-tag light", contentText(update, "label")), element("small", "", day(update.date)));
      body.append(element("h4", "", contentText(update, "title")), element("p", "", contentText(update, "body")));
      if (["events", "albums", "backup", "mylist"].includes(update.action)) body.append(button(contentText(update, "actionText"), () => action(update.action)));
      card.append(meta, body); return card;
    }));
  }
  function connectionLabel() {
    const on = day(news.checkedOn);
    byId("community-offline").textContent = newsState === "asking" ? tx("A procurar novidades…", "Looking for updates…") :
      newsState === "fresh" ? tx("Fontes consultadas em " + on + " · confirmada agora", "Sources checked on " + on + " · confirmed just now") :
      tx("Fontes consultadas em " + on + " · última informação guardada", "Sources checked on " + on + " · last saved information");
    byId("community-checked").textContent = tx("Consultado em ", "Checked on ") + on;
  }
  function renderLanguage() {
    language = CommunityI18n.resolve(preference, phoneLanguages());
    CommunityI18n.apply(dialog, language);
    byId("community-language").value = preference;
    byId("community-open").textContent = tx("Comunidade e eventos", "Community and events");
    byId("community-from-cols").textContent = tx("Explorar eventos e novidades", "Explore events and updates");
    byId("community-open").lang = byId("community-from-cols").lang = language;
    const entry = document.querySelector(".community-entry .wrap>span");
    entry.textContent = tx("O teu álbum. A próxima troca.", "Your album. Your next swap."); entry.lang = language;
    renderSources(); renderUpdates(); renderEvents(); renderReleases(); connectionLabel();
    document.dispatchEvent(new CustomEvent("collectibles-language-change", { detail: { language } }));
  }
  function changeLanguage() {
    preference = byId("community-language").value;
    if (!["auto", "pt", "en"].includes(preference)) preference = "auto";
    let saved = true;
    try { localStorage.setItem(LANGUAGE_KEY, preference); } catch (_) { saved = false; }
    renderLanguage();
    tell(saved ? tx("Idioma guardado neste navegador. Aplica-se a toda a app.", "Language saved in this browser. It applies to the whole app.") : tx("Idioma aplicado nesta visita. O navegador não conseguiu guardar a preferência.", "Language applied for this visit. Your browser could not save the preference."));
  }
  function open(event) {
    opener = event.currentTarget; restoreFocus = true;
    if (byId("cols").open) byId("cols").close();
    tell(""); readSaved(); renderEvents(); renderReleases(); refreshNews();
    dialog.showModal(); document.body.classList.add("community-is-open"); dialog.scrollTop = 0;
  }
  try {
    renderLanguage();
    byId("community-language").addEventListener("change", changeLanguage);
    addEventListener("languagechange", () => { if (preference === "auto") renderLanguage(); });
    byId("community-open").addEventListener("click", open);
    byId("community-from-cols").addEventListener("click", open);
    byId("community-close").addEventListener("click", close);
    dialog.addEventListener("close", () => {
      document.body.classList.remove("community-is-open");
      const returnTo = opener?.id === "community-from-cols" ? byId("colbtn") : opener;
      if (restoreFocus) returnTo?.focus({ preventScroll: true });
      restoreFocus = true;
    });
    for (const b of dialog.querySelectorAll("[data-community-page]")) b.addEventListener("click", () => changePage(b.dataset.communityPage));
    for (const b of dialog.querySelectorAll("[data-community-country]")) b.addEventListener("click", () => {
      country = b.dataset.communityCountry;
      for (const c of dialog.querySelectorAll("[data-community-country]")) c.setAttribute("aria-pressed", String(c === b));
      renderEvents();
    });
    for (const b of dialog.querySelectorAll("[data-community-action]")) b.addEventListener("click", () => action(b.dataset.communityAction));
    for (const b of dialog.querySelectorAll("[data-release-market]")) b.addEventListener("click", () => { market = b.dataset.releaseMarket; renderReleases(); });
    byId("community-query").addEventListener("input", renderEvents);
    byId("community-saved").addEventListener("change", renderEvents);
    byId("community-past").addEventListener("change", renderEvents);
    addEventListener("online", () => { if (dialog.open) refreshNews(); else connectionLabel(); }); addEventListener("offline", connectionLabel);
    addEventListener("storage", (event) => { if (event.key === SAVED_KEY && dialog.open) { readSaved(); renderEvents(); }
      if (event.key === LANGUAGE_KEY) { preference = readLanguagePreference(); renderLanguage(); } });
  } catch (error) {
    // Keep an optional information view from interrupting the album startup.
    byId("community-open").textContent = tx("Comunidade indisponível nesta versão", "Community unavailable in this version");
    byId("community-open").disabled = true;
    byId("community-from-cols").hidden = true;
  }
})();
