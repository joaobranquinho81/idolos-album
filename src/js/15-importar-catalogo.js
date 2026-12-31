// ---- Review a catalogue file, then register it without writing any inventory ----
let catalogueReview = null, catalogueFileGeneration = 0;
function clearCatalogueReview() {
  catalogueReview = null; catalogueFileGeneration++;
  $("catfile").value = ""; $("catreview").innerHTML = "";
}
function catalogueReviewError(message) {
  catalogueReview = null;
  $("catreview").innerHTML = '<p class="err">' + esc(message) + "</p>";
}
function catalogueSnapshot(c) {
  return {
    registry: localStorage.getItem(CATALOGUE_KEY), own: localStorage.getItem(OWN_KEY),
    moves: localStorage.getItem(movesKey(c)), promises: localStorage.getItem(promisesKey(c))
  };
}
function reviewCatalogue(text) {
  catalogueReview = null;
  try {
    const checked = Catalogues.parse(text);
    if (!checked.ok) { catalogueReviewError(checked.errors.join(" ")); return; }
    const definitions = Catalogues.registry(localStorage.getItem(CATALOGUE_KEY));
    const plan = Catalogues.plan(checked.value, definitions, [...BUILT_IN, ...ownList()].map((c) => c.id));
    if (!plan.ok) { catalogueReviewError(plan.errors.join(" ")); return; }
    if (plan.action === "duplicate") { $("catreview").innerHTML = '<p class="sum">Este catálogo já está guardado com a mesma revisão.</p>'; return; }
    const c = Catalogues.collection(plan.value), d = c.definition;
    const source = d.source.url ? '<a href="' + esc(d.source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(d.source.label) + "</a>" : esc(d.source.label);
    const rows = [["Editora", d.publisher], ["Época", d.season], ["Edição", d.edition], ["Mercado", d.market], ["Lançamento", Catalogues.releaseLabel(d)]];
    const named = d.cards.filter((card) => card.name).length, images = d.cards.filter((card) => card.image.status === "provided").length;
    const warnings = [...new Set([...checked.warnings, ...plan.warnings])].filter((text) => !text.startsWith("Fonte, data e imagens"));
    $("catreview").innerHTML = '<div class="confirm"><h4>' + esc(d.title) + '</h4><p class="sum">' + c.baseTotal + ' de base' +
      (c.optionalTotal ? " + " + c.optionalTotal + " opcionais" : "") + " · " + c.total + " códigos</p>" +
      '<dl class="catmeta">' + rows.map(([label, value]) => "<dt>" + esc(label) + "</dt><dd>" + esc(value) + "</dd>").join("") +
      "<dt>Fonte indicada</dt><dd>" + source + "</dd></dl>" +
      "<p>" + named + " com nome · " + images + " referências de imagem. Nesta versão, os catálogos importados mostram códigos e nomes; não carregam essas imagens.</p>" +
      '<p class="muted">Fonte, edição, lançamento e imagens são informações do ficheiro. A aplicação ainda não as verificou.</p>' +
      (plan.action === "update" ? "<p>Revisão " + plan.old.revision + " → " + d.revision + ": " + plan.diff.addedCodes.length + " códigos novos, " + plan.diff.changedNames.length + " nomes ou assuntos alterados.</p>" : "") +
      (warnings.length ? '<p class="muted">' + warnings.map(esc).join(" ") + "</p>" : "") +
      "<p>As quantidades e as prometidas que já tens são preservadas.</p>" +
      '<div class="row"><button type="button" class="btn gold" id="catconfirm">' + (plan.action === "update" ? "Atualizar catálogo" : "Adicionar coleção") +
      '</button><button type="button" class="alt" id="catcancel">Cancelar</button></div></div>';
    catalogueReview = { definition: plan.value, action: plan.action, snapshot: catalogueSnapshot(c), generation: catalogueFileGeneration };
  } catch (e) { catalogueReviewError(e.message || "Não consegui preparar este catálogo. Nenhuma coleção foi alterada."); }
}
async function readCatalogueFile() {
  const generation = ++catalogueFileGeneration, file = $("catfile").files?.[0];
  // Capture the File, then clear the chooser on every attempt (even bad files).
  $("catfile").value = ""; catalogueReview = null; $("catreview").innerHTML = "";
  if (!file) return;
  if (file.size > Catalogues.MAX_BYTES) { catalogueReviewError("Escolhe um catálogo JSON até 2 MB."); return; }
  try {
    if (canSave && !(await settleTaps())) throw new Error("Há alterações por guardar. Guarda-as e volta a escolher o ficheiro.");
    const text = await file.text();
    if (generation === catalogueFileGeneration) reviewCatalogue(text);
  } catch (e) {
    if (generation === catalogueFileGeneration) catalogueReviewError(e.message || "Não consegui abrir esse ficheiro. Escolhe-o novamente.");
  } finally { if (generation === catalogueFileGeneration) $("catfile").value = ""; }
}
async function confirmCatalogue(button) {
  const reviewed = catalogueReview;
  if (!reviewed) return;
  catalogueReview = null; button.disabled = true;
  try {
    if (!canSave) throw new Error("Este telemóvel ainda não consegue guardar. Reabre a página antes de importar.");
    if (!(await settleTaps())) throw new Error("Há alterações por guardar. Guarda-as e volta a escolher o ficheiro.");
    const result = await withCollectionWrite(() => {
      if (reviewed.generation !== catalogueFileGeneration) return { cancelled: true };
      if (Object.keys(TAP).length) return { refuse: "Há novos toques por guardar. Guarda-os e volta a escolher o ficheiro." };
      const c = Catalogues.collection(reviewed.definition), current = catalogueSnapshot(c);
      if (JSON.stringify(current) !== JSON.stringify(reviewed.snapshot)) return { refuse: "A coleção mudou desde a revisão. Escolhe novamente o ficheiro para rever as diferenças." };
      const definitions = Catalogues.registry(current.registry);
      const fresh = Catalogues.plan(reviewed.definition, definitions, [...BUILT_IN, ...ownList()].map((c) => c.id));
      if (!fresh.ok || fresh.action !== reviewed.action) return { refuse: fresh.errors.join(" ") || "O catálogo mudou. Volta a rever o ficheiro." };
      const next = fresh.action === "update" ? definitions.map((d) => d.id === fresh.value.id ? fresh.value : d) : [...definitions, fresh.value];
      if (!writeAll({ [CATALOGUE_KEY]: JSON.stringify(next), [CHOICE_KEY]: c.id })) return false;
      return { committed: true };
    });
    if (result?.committed) { location.reload(); return; }
    if (result?.cancelled || reviewed.generation !== catalogueFileGeneration) return;
    if (result?.refuse) { catalogueReviewError(result.refuse); return; }
    catalogueReviewError(collectionWriteMessage("Não consegui guardar o catálogo. Nada foi alterado. Verifica o espaço disponível e volta a escolher o ficheiro."));
  } catch (e) {
    if (reviewed.generation === catalogueFileGeneration) catalogueReviewError(e.message || "Não consegui guardar o catálogo. Nenhuma quantidade foi alterada.");
  }
}
$("catfile").addEventListener("change", readCatalogueFile);
$("catreview").addEventListener("click", (e) => {
  if (e.target.id === "catcancel") clearCatalogueReview();
  if (e.target.id === "catconfirm") confirmCatalogue(e.target);
});
