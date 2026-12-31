// A read-only plan for the open album. Existing swap controls still own every trade.
(() => {
  "use strict";
  const byId = (id) => document.getElementById(id);
  const dialog = byId("finish-plan"), launch = byId("finish-open");
  if (!dialog || !launch) return;
  let language = "pt", sessionLanguage = null, labelledLanguage = null, includeOptional = true, returnFocus = true, currentPlan = null;
  const tx = (pt, en) => language === "en" ? en : pt;
  const node = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  function readLanguage() {
    if (sessionLanguage === "pt" || sessionLanguage === "en") return sessionLanguage;
    let preference = "auto";
    try { preference = localStorage.getItem("collectibles.language.v1") || "auto"; } catch (_) {}
    return CommunityI18n.resolve(preference, navigator.languages || [navigator.language]);
  }
  function tell(message) { byId("finish-status").textContent = message; }
  function declaredEdition() {
    const definition = COL.catalogue ? COL.definition : null;
    if (definition) {
      const parts = [
        tx("Edição: ", "Edition: ") + definition.edition,
        tx("Mercado: ", "Market: ") + definition.market,
        tx("Revisão: ", "Revision: ") + definition.revision
      ];
      return parts.join(" · ");
    }
    return COL.own
      ? tx("Coleção numerada criada por ti.", "Your custom numbered collection.")
      : tx("A edição desta coleção não foi verificada de forma independente nesta vista. Confirma-a na tua caderneta antes de trocar.", "This collection's edition has not been independently verified in this view. Check your album before swapping.");
  }
  function labels() {
    language = readLanguage(); dialog.lang = language; launch.lang = language;
    launch.hidden = !!VIEW;
    if (language === labelledLanguage) return;
    labelledLanguage = language;
    launch.textContent = tx("Concluir este álbum", "Finish this album");
    const texts = {
      "finish-kicker": tx("A tua próxima troca", "Your next swap"),
      "finish-title": tx("Concluir este álbum", "Finish this album"),
      "finish-intro": tx("Vê o que te falta e as repetidas disponíveis na coleção aberta.", "See what you still need and the duplicates available in your open collection."),
      "finish-goal-label": tx("O meu objetivo", "My goal"),
      "finish-all": tx("Todos os códigos", "All codes"),
      "finish-base": tx("Só a coleção base", "Base collection only"),
      "finish-progress-label": tx("O teu progresso", "Your progress"),
      "finish-missing-label": tx("em falta", "missing codes"),
      "finish-available-label": tx("exemplares para trocar", "copies available to swap"),
      "finish-promised-label": tx("exemplares prometidos", "promised copies"),
      "finish-nearest-title": tx("Secções com menos códigos em falta", "Sections with the fewest missing codes"),
      "finish-nearest-note": tx("Escolhe uma secção para ver os códigos que te faltam. Esta ordem conta códigos; não prevê a facilidade de os encontrar.", "Open a section to see the codes you need. This order counts codes; it does not predict how easy they are to find."),
      "finish-list-label": tx("A tua lista de códigos em falta", "Your missing-code list"),
      "finish-list-note": tx("Copia esta lista para a leres ou enviares a outra pessoa. Confirma a mesma coleção e edição antes de trocar.", "Copy this list to read it or send it to someone. Check that you have the same collection and edition before swapping."),
      "finish-copy": tx("Copiar os códigos em falta", "Copy missing codes"),
      "finish-swap": tx("Abrir modo de troca", "Open swap mode"),
      "finish-tool-language": tx("", "The existing swap tools open in Portuguese for now."),
      "finish-footnote": tx("Este plano usa as quantidades e promessas que já estão no teu álbum. A disponibilidade da outra pessoa precisa de confirmação.", "This plan uses the quantities and promises already in your album. The other person's availability still needs confirmation.")
    };
    for (const [id, text] of Object.entries(texts)) byId(id).textContent = text;
    byId("finish-close").setAttribute("aria-label", tx("Fechar", "Close"));
    byId("finish-tool-language").hidden = language !== "en";
    byId("finish-album").textContent = COL.title;
    byId("finish-edition").textContent = (COL.catalogue ? tx("Informação do catálogo importado · ", "From the imported catalogue · ") : "") + declaredEdition();
  }
  function missingText(plan) {
    return FinishPlanModel.missingList(plan, {
      title: COL.title, marker: LIST_MARK, language,
      formatCodes: (codes) => SET.ranges(codes, "-")
    });
  }
  function nearestSections(plan) {
    const target = byId("finish-nearest");
    const openIds = new Set([...target.querySelectorAll("details[open]")].map((item) => item.dataset.finishSection));
    const focusedId = document.activeElement?.closest("[data-finish-section]")?.dataset.finishSection;
    const cards = plan.nearest.slice(0, 5).map((section) => {
      const card = node("details", "finish-nearest-card");
      card.dataset.finishSection = section.id; card.open = openIds.has(section.id);
      const summary = node("summary", "", section.name);
      const n = section.missingCodes.length;
      summary.append(node("span", "", tx(n + " em falta", n + (n === 1 ? " code missing" : " codes missing"))));
      card.append(summary, node("p", "", section.missingCodes.join(" · ")));
      return card;
    });
    if (!cards.length) cards.push(node("p", "finish-note", plan.total ? tx("Todas as secções deste objetivo estão completas.", "Every section in this goal is complete.") : tx("Não há secções com códigos para mostrar.", "There are no sections with codes to show.")));
    target.replaceChildren(...cards);
    if (focusedId) [...target.querySelectorAll("details")].find((item) => item.dataset.finishSection === focusedId)?.querySelector("summary")?.focus({ preventScroll: true });
  }
  function unavailable(message) {
    currentPlan = null; byId("finish-content").hidden = true;
    byId("finish-copy").disabled = true;
    byId("finish-pending").hidden = true;
    byId("finish-problem").hidden = false;
    byId("finish-problem").textContent = message;
    tell("");
  }
  function render() {
    labels();
    if (!dialog.open) return;
    try {
      if (!Array.isArray(MOVES) || damaged || collectionWriteRecovered ||
          collectionWriteProblem === WRITE_RECOVERY || collectionWriteProblem === WRITE_RELOAD) {
        throw new Error("Album quantities are unreadable or awaiting recovery.");
      }
      const reservations = readPromiseSnapshot();
      if (!reservations.ok) {
        unavailable(tx("Não foi possível ler as cartas prometidas. Não podemos confirmar as repetidas disponíveis. Este plano fica indisponível; o álbum não foi alterado.", "Your promised copies could not be read. Available duplicates cannot be confirmed. This plan is unavailable; the album has not been changed."));
        return;
      }
      const quantities = Object.fromEntries(ALL.map((code) => [code, held(code)]));
      const promised = Object.fromEntries(ALL.map((code) => [code, 0]));
      for (const reservation of reservations.promises) promised[reservation.code] += reservation.n;
      const hasOptional = SET.sections.some((section) => section.optional === true);
      if (!hasOptional) includeOptional = true;
      const plan = FinishPlanModel.build({ sections: SET.sections, quantities, promised }, { includeOptional });
      currentPlan = plan;
      byId("finish-problem").hidden = true; byId("finish-content").hidden = false;
      byId("finish-scope").hidden = !hasOptional;
      byId("finish-all").setAttribute("aria-pressed", String(includeOptional));
      byId("finish-base").setAttribute("aria-pressed", String(!includeOptional));
      byId("finish-missing-count").textContent = String(plan.missingCodes.length);
      byId("finish-available-count").textContent = String(plan.availableCopies);
      byId("finish-promised-count").textContent = String(plan.promisedCopies);
      const distinct = plan.available.length;
      byId("finish-distinct-note").textContent = tx("As repetidas disponíveis correspondem a " + distinct + (distinct === 1 ? " código diferente." : " códigos diferentes."), "Available duplicate copies cover " + distinct + (distinct === 1 ? " different code." : " different codes."));
      byId("finish-progress-text").textContent = tx(plan.ownedUnique + " de " + plan.total + " códigos · " + plan.percent + "%", plan.ownedUnique + " of " + plan.total + " codes · " + plan.percent + "%");
      byId("finish-progress").value = plan.percent;
      byId("finish-scope-note").textContent = includeOptional
        ? tx("Contamos todos os códigos. As repetidas disponíveis já excluem as prometidas.", "All codes are included. Available duplicates already exclude promised copies.")
        : tx("Contamos apenas os códigos da coleção base, incluindo as repetidas. Os opcionais continuam no teu álbum.", "Only base-collection codes and their duplicates are counted. Optional codes remain in your album.");
      byId("finish-complete").hidden = !plan.complete || !plan.total;
      byId("finish-complete").textContent = tx("Tens todos os códigos deste objetivo. Ainda podes ajudar alguém com as tuas repetidas.", "You have every code in this goal. Your duplicates can still help another collector.");
      const pending = Object.keys(TAP).length > 0 || unsaved;
      byId("finish-pending").hidden = !pending;
      byId("finish-pending").textContent = unsaved
        ? tx("As últimas alterações ainda não ficaram guardadas. O álbum está a tentar outra vez. Confirma a gravação antes de saíres.", "The latest changes could not be saved. The album is retrying. Check that saving succeeds before leaving.")
        : tx("A guardar as últimas alterações. Este plano já as inclui.", "Saving the latest changes. This plan already includes them.");
      byId("finish-nearest-section").hidden = plan.sections.filter((section) => section.total > 0).length < 2;
      const autographRule = COL.id === "idolos" && plan.available.some((entry) => isAuto(entry.code));
      byId("finish-autographs").hidden = !autographRule;
      byId("finish-autographs").textContent = tx("Os autógrafos continuam a trocar-se apenas por outros autógrafos.", "Autographs still swap only for other autographs.");
      const hasDraft = [state.dget, state.dgive, state.friend, state.para].some((value) => typeof value === "string" && value.trim());
      byId("finish-draft").hidden = !hasDraft;
      byId("finish-draft").textContent = tx("Tens uma troca por terminar. Abrir o modo de troca retoma esse rascunho; revê-o antes de confirmar.", "You have an unfinished swap. Opening swap mode resumes that draft; review it before confirming.");
      nearestSections(plan);
      const list = byId("finish-list"), text = missingText(plan);
      if (list.value !== text) {
        const selected = document.activeElement === list, start = list.selectionStart, end = list.selectionEnd;
        list.value = text;
        if (selected) list.setSelectionRange(Math.min(start, text.length), Math.min(end, text.length));
      }
      byId("finish-copy").disabled = !plan.total;
    } catch (_) {
      unavailable(tx("Não foi possível preparar este plano com os dados atuais. O álbum não foi alterado. Fecha esta janela e verifica a coleção.", "The plan could not be prepared from the current data. The album has not been changed. Close this window and check the collection."));
    }
  }
  function open() {
    if (VIEW) return;
    returnFocus = true; tell("");
    dialog.showModal(); document.body.classList.add("finish-plan-is-open");
    render(); dialog.scrollTop = 0;
    byId("finish-close").focus({ preventScroll: true });
  }
  async function copyMissing() {
    if (!currentPlan) return;
    const input = byId("finish-list");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(input.value);
      tell(tx("Lista copiada. Escolhe onde a queres enviar.", "List copied. Choose where you want to send it."));
    } catch (_) {
      input.focus(); input.select();
      tell(tx("Selecionámos a lista. Usa Copiar no teu dispositivo.", "The list is selected. Use Copy on your device."));
    }
  }
  function openSwap() {
    const link = document.querySelector('.dock a[href="#swapper"]');
    if (VIEW || !link) return;
    returnFocus = false; dialog.close();
    link.click();                         // existing handler enters swap mode and retains normal checks
    byId("swapgo")?.focus({ preventScroll: true });
  }
  launch.addEventListener("click", open);
  byId("finish-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    document.body.classList.remove("finish-plan-is-open");
    if (returnFocus) launch.focus({ preventScroll: true });
    returnFocus = true;
  });
  byId("finish-all").addEventListener("click", () => { includeOptional = true; render(); tell(""); });
  byId("finish-base").addEventListener("click", () => { includeOptional = false; render(); tell(""); });
  byId("finish-copy").addEventListener("click", copyMissing);
  byId("finish-swap").addEventListener("click", openSwap);
  document.addEventListener("collectibles-album-rendered", render);
  document.addEventListener("collectibles-save-state-change", render);
  document.addEventListener("collectibles-language-change", (event) => {
    sessionLanguage = ["pt", "en"].includes(event.detail?.language) ? event.detail.language : null;
    render();
  });
  addEventListener("languagechange", render);
  addEventListener("storage", (event) => { if (event.key === "collectibles.language.v1") { sessionLanguage = null; render(); } });
  labels();
})();
