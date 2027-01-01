// ---- Review a catalogue file, then register it without writing any inventory ----
let catalogueReview = null, catalogueFileGeneration = 0, catalogueReviewLanguage = LANGUAGE, catalogueFromLibrary = null;   // the library gives a way back
const catalogueReviewText = (pt, en) => catalogueReviewLanguage === "en" ? en : pt;
function clearCatalogueReview() {
  catalogueReview = null; catalogueFileGeneration++;
  catalogueReviewLanguage = LANGUAGE;
  $("catfile").value = ""; $("catreview").innerHTML = ""; $("catreview").lang = LANGUAGE; delete $("cols").dataset.reviewing; catalogueFromLibrary = null;
}
// A refusal gives the window back: the shelf for a collector, the chooser for the administrator.
// Who came from the library chose no file, so the way to try again is said in their own words.
const catalogueRedo = (file, library) => catalogueFromLibrary ? library : file;
function catalogueReviewError(message) {
  const back = catalogueFromLibrary, tx = catalogueReviewText;
  catalogueReview = null; delete $("cols").dataset.reviewing;
  $("catreview").innerHTML = '<p class="err">' + esc(L(message)) + "</p>" +
    (back ? '<div class="row"><button type="button" class="alt" id="catcancel">' + tx("Voltar à biblioteca", "Back to the library") + "</button></div>" : "");
  $("catreview").scrollIntoView?.({ block: "nearest" });
}
function catalogueSnapshot(c) {
  return {
    registry: localStorage.getItem(CATALOGUE_KEY), own: localStorage.getItem(OWN_KEY),
    moves: localStorage.getItem(movesKey(c)), promises: localStorage.getItem(promisesKey(c))
  };
}
function reviewCatalogue(text, language = LANGUAGE) {
  catalogueReviewLanguage = language === "en" ? "en" : "pt";
  $("catreview").lang = catalogueReviewLanguage;
  const tx = catalogueReviewText;
  catalogueReview = null;
  try {
    const checked = Catalogues.parse(text);
    if (!checked.ok) { catalogueReviewError(tx(checked.errors.join(" "), "This catalogue could not be validated. No albums were changed.")); return; }
    const definitions = Catalogues.registry(localStorage.getItem(CATALOGUE_KEY));
    const plan = Catalogues.plan(checked.value, definitions, [...BUILT_IN, ...ownList()].map((c) => c.id));
    if (!plan.ok) { catalogueReviewError(tx(plan.errors.join(" "), "This catalogue conflicts with an existing album or revision. No albums were changed.")); return; }
    if (plan.action === "duplicate") { $("catreview").innerHTML = '<p class="sum">' + tx("Este catálogo já está guardado com a mesma revisão.", "This catalogue is already saved with the same revision.") + '</p>'; $("catreview").scrollIntoView?.({ block: "nearest" }); return; }
    const c = Catalogues.collection(plan.value), d = c.definition;
    const source = d.source.url ? '<a href="' + esc(d.source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(d.source.label) + "</a>" : esc(d.source.label);
    const release = d.release.precision === "unknown" ? tx("Data desconhecida", "Date unknown") :
      (d.release.precision === "year" ? tx("Ano indicado: ", "Stated year: ") : d.release.precision === "month" ? tx("Mês indicado: ", "Stated month: ") : tx("Dia indicado: ", "Stated day: ")) + d.release.value;
    const rows = [[tx("Editora", "Publisher"), d.publisher], [tx("Época", "Season"), d.season], [tx("Edição", "Edition"), d.edition], [tx("Mercado", "Market"), d.market], [tx("Lançamento", "Release"), release]];
    const named = d.cards.filter((card) => card.name).length, images = d.cards.filter((card) => card.image.status === "provided").length;
    const warnings = [...new Set([...checked.warnings, ...plan.warnings])].filter((text) => !text.startsWith("Fonte, data e imagens"));
    const warningEnglish = {
      "Alguns códigos distinguem maiúsculas de minúsculas. Nesses casos, escreve o código exatamente como está no catálogo.": "Some codes are case-sensitive. Enter those codes exactly as printed in the catalogue.",
      "Há códigos com separadores. Usa o formato entre aspas que a aplicação mostra nas listas.": "Some codes contain separators. Use the quoted format shown in the app's lists.",
      "O ficheiro contém uma declaração de verificação. Essa declaração não foi verificada pela aplicação.": "The file contains a verification claim. The app has not verified that claim.",
      "Há outra coleção com a mesma editora, época, edição e mercado. Confirma que este título é uma coleção diferente.": "Another collection has the same publisher, season, edition and market. Check that this title is a different collection."
    };
    // From the library it reads like a collection: the cover, how many there are, what is kept. The file's own details stay folded.
    const units = c.word === "carta" ? [tx(" cartas", " cards"), tx(" carta", " card")] : [tx(" cromos", " stickers"), tx(" cromo", " sticker")], count = (n, many) => n + (n === 1 ? many[1] : many[0]);
    const official = officialListOf(d.id), file = coverOf(d.id), pictures = !!CATALOGUE_PICTURES.albums?.[d.id];
    const details = '<dl class="catmeta">' + rows.map(([label, value]) => "<dt>" + esc(label) + "</dt><dd>" + esc(value) + "</dd>").join("") +
      "<dt>" + tx("Fonte indicada", "Listed source") + "</dt><dd>" + source + "</dd></dl>" +
      "<p>" + c.baseTotal + tx(" de base", " base") + (c.optionalTotal ? " + " + c.optionalTotal + tx(" opcionais", " optional") : "") + " · " + c.total + tx(" códigos", " codes") + " · " +
      (pictures ? named + tx(" com nome · com as fotografias dos cromos.", " named · with the sticker photographs.") : named + tx(" com nome · ", " named · ") + images + tx(" referências de imagem. Nesta versão, os catálogos importados mostram códigos e nomes; não carregam essas imagens.", " image references. Imported catalogues currently display codes and names; they do not load those images.")) + "</p>" +
      '<p class="muted">' + tx("Fonte, edição, lançamento e imagens são informações do ficheiro. A aplicação ainda não as verificou.", "Source, edition, release and image details come from the catalogue. The app has not independently verified them.") + "</p>" +
      (warnings.length ? '<p class="muted">' + warnings.map((warning) => esc(tx(warning, warningEnglish[warning] || warning))).join(" ") + "</p>" : "");
    $("catreview").innerHTML = '<div class="confirm newalbum">' +
      '<span class="cover" aria-hidden="true">' + "<i>" + esc(initials(d.title)) + "</i>" + (file ? '<img src="' + esc(file) + '" alt="" decoding="async">' : "") + "</span>" +
      "<div><h4>" + esc(d.title) + '</h4><p class="muted">' + esc([d.publisher, d.season].filter(Boolean).join(" · ")) + '</p><p class="sum">' + count(c.baseTotal, units) +
      (c.optionalTotal ? " · " + c.optionalTotal + (c.optionalTotal === 1 ? tx(" extra", " extra") : tx(" extras", " extras")) : "") + "</p></div>" +
      (plan.action === "update" ? '<p class="wide">' + tx("Revisão ", "Revision ") + plan.old.revision + " → " + d.revision + ": " + plan.diff.addedCodes.length + tx(" códigos novos, ", " new codes, ") + plan.diff.changedNames.length + tx(" nomes ou assuntos alterados.", " changed names or subjects.") + "</p>" : "") +
      '<p class="wide">' + (plan.action === "update" ? tx("As quantidades e as prometidas que já tens são preservadas.", "Your existing quantities and promised copies are preserved.") : tx("Entra vazio na tua estante. Os outros álbuns ficam como estão.", "It joins your shelf empty. Your other albums stay as they are.")) +
      (official ? ' <a href="' + esc(official) + '" target="_blank" rel="noopener noreferrer">' + tx("Lista oficial (PDF)", "Official list (PDF)") + "</a>" : "") + "</p>" +
      '<div class="row wide"><button type="button" class="btn gold" id="catconfirm">' + (plan.action === "update" ? tx("Atualizar catálogo", "Update catalogue") : tx("Juntar à estante", "Add to my shelf")) +
      '</button><button type="button" class="alt" id="catcancel">' + (catalogueFromLibrary ? tx("Agora não", "Not now") : tx("Cancelar", "Cancel")) + "</button></div>" +
      '<details class="wide catdetails"' + (catalogueFromLibrary ? "" : " open") + "><summary>" + tx("Ver a ficha da lista", "See the list details") + "</summary>" + details + "</details></div>";
    $("cols").dataset.reviewing = "1";
    catalogueReview = { definition: plan.value, action: plan.action, snapshot: catalogueSnapshot(c), generation: catalogueFileGeneration };
  } catch (e) { catalogueReviewError(tx(e.message || "Não consegui preparar este catálogo. Nenhuma coleção foi alterada.", "This catalogue could not be prepared. No albums were changed.")); }
}
// The directory supplies an embedded, validated definition to the same review.
// This stage reads only; the existing confirmation remains the sole installer.
function reviewCatalogueDefinition(definition, { language = "pt", back = null } = {}) {
  clearCatalogueReview(); catalogueFromLibrary = back;
  try { reviewCatalogue(JSON.stringify(definition), language); }
  catch (_) { catalogueReviewError(language === "en" ? "This catalogue could not be prepared. No albums were changed." : "Não consegui preparar este catálogo. Nenhuma coleção foi alterada."); }
  return !!catalogueReview;
}
async function readCatalogueFile() {
  catalogueReviewLanguage = LANGUAGE;
  $("catreview").lang = LANGUAGE;
  const generation = ++catalogueFileGeneration, file = $("catfile").files?.[0];
  // Capture the File, then clear the chooser on every attempt (even bad files).
  $("catfile").value = ""; catalogueReview = null; $("catreview").innerHTML = ""; delete $("cols").dataset.reviewing; catalogueFromLibrary = null;
  if (!file) return;
  if (file.size > Catalogues.MAX_BYTES) { catalogueReviewError(L("Escolhe um catálogo JSON até 2 MB.")); return; }
  try {
    if (canSave && !(await settleTaps())) throw new Error(L("Há alterações por guardar. Guarda-as e volta a escolher o ficheiro."));
    const text = await file.text();
    if (generation === catalogueFileGeneration) reviewCatalogue(text);
  } catch (e) {
    if (generation === catalogueFileGeneration) catalogueReviewError(e.message || L("Não consegui abrir esse ficheiro. Escolhe-o novamente."));
  } finally { if (generation === catalogueFileGeneration) $("catfile").value = ""; }
}
async function confirmCatalogue(button) {
  const reviewed = catalogueReview;
  if (!reviewed) return;
  catalogueReview = null; button.disabled = true;
  const tx = catalogueReviewText;
  try {
    if (!canSave) throw new Error(tx("Este telemóvel ainda não consegue guardar. Reabre a página antes de importar.", "This browser cannot save yet. Reopen the page before adding a catalogue."));
    if (!(await settleTaps())) throw new Error(tx("Há alterações por guardar. " + catalogueRedo("Guarda-as e volta a escolher o ficheiro.", "Guarda-as e escolhe a coleção outra vez na biblioteca."), "There are unsaved changes. Save them, then review the catalogue again."));
    const result = await withCollectionWrite(() => {
      if (reviewed.generation !== catalogueFileGeneration) return { cancelled: true };
      if (Object.keys(TAP).length) return { refuse: tx("Há novos toques por guardar. " + catalogueRedo("Guarda-os e volta a escolher o ficheiro.", "Guarda-os e escolhe a coleção outra vez na biblioteca."), "There are new unsaved taps. Save them, then review the catalogue again.") };
      const c = Catalogues.collection(reviewed.definition), current = catalogueSnapshot(c);
      if (JSON.stringify(current) !== JSON.stringify(reviewed.snapshot)) return { refuse: tx("A coleção mudou desde a revisão. " + catalogueRedo("Escolhe novamente o ficheiro para rever as diferenças.", "Volta à biblioteca e escolhe-a outra vez."), "The album changed after your review. Review the catalogue again to see the differences.") };
      const definitions = Catalogues.registry(current.registry);
      const fresh = Catalogues.plan(reviewed.definition, definitions, [...BUILT_IN, ...ownList()].map((c) => c.id));
      if (!fresh.ok || fresh.action !== reviewed.action) return { refuse: tx(fresh.errors.join(" ") || "O catálogo mudou. " + catalogueRedo("Volta a rever o ficheiro.", "Volta à biblioteca e escolhe a coleção outra vez."), "The catalogue changed or conflicts with a saved revision. Review it again before adding it.") };
      const next = fresh.action === "update" ? definitions.map((d) => d.id === fresh.value.id ? fresh.value : d) : [...definitions, fresh.value];
      if (!writeAll({ [CATALOGUE_KEY]: JSON.stringify(next), [CHOICE_KEY]: c.id })) return false;
      return { committed: true };
    });
    if (result?.committed) { reloadPage(); return; }
    if (result?.cancelled || reviewed.generation !== catalogueFileGeneration) return;
    if (result?.refuse) { catalogueReviewError(result.refuse); return; }
    const failed = collectionWriteProblem === WRITE_NO_LOCKS ? "Update this browser to add catalogues safely. You can continue using your current albums." :
      collectionWriteProblem === WRITE_RECOVERY ? "A save still needs recovery. Close the other tabs and reopen this page before changing an album. Recovery data has been preserved." :
      collectionWriteProblem === WRITE_RELOAD ? "The previous save was recovered. Reopen this page before changing an album." :
      "The catalogue could not be saved. No album quantities were changed. Reopen the page and review it again.";
    catalogueReviewError(tx(collectionWriteMessage("Não consegui guardar o catálogo. Nada foi alterado. Verifica o espaço disponível e " + catalogueRedo("volta a escolher o ficheiro.", "escolhe a coleção outra vez na biblioteca.")), failed));
  } catch (e) {
    if (reviewed.generation === catalogueFileGeneration) catalogueReviewError(e.message || tx("Não consegui guardar o catálogo. Nenhuma quantidade foi alterada.", "The catalogue could not be saved. No album quantities were changed."));
  }
}
$("catfile").addEventListener("change", readCatalogueFile);
$("catreview").addEventListener("click", (e) => {
  if (e.target.id === "catcancel") { const back = catalogueFromLibrary; clearCatalogueReview(); if (back) { $("cols").close(); back(); } }
  if (e.target.id === "catconfirm") confirmCatalogue(e.target);
});
