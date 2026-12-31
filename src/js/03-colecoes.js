// ---- The collections. The page always shows one of them; choosing another one stores the choice and opens the page again,
// so nothing of one collection can stay in memory while another one is shown. Each collection has its own saved album. ----
const BUILT_IN = [
  { id: "idolos", title: "Ídolos 2026-27", word: "carta", store: CONFIG.storeKey, mark: "IDOLOS-TROCA", total: 314, ask: "Escreve números: 5 10 26x2", example: "12 45 77-80 S3 AU-2", lists: "Repetidas: 12, 45, 77-80\nFaltam: 1-4, 132", copy: "5x2 12 77" },
  { id: "mundial26", title: "Mundial 2026", word: "cromo", store: "mundial-2026-album", mark: "MUNDIAL26-TROCA", total: 980, ask: "Escreve: POR 5 10x2 BRA 3", example: "POR 5 10-12 BRA 3 FWC 1", lists: "Repetidas: POR 5, 10 · BRA 3\nFaltam: ARG 1-4 · 00", copy: "POR 5x2 12 · BRA 3" }
];
// A collection made by the collector: a name and its last number. The name and the size also make the mark used in swaps,
// so two phones that added the same collection by hand understand each other.
const OWN_KEY = "colecoes-minhas", CHOICE_KEY = "colecao-aberta";
const sizeOk = (n) => Number.isInteger(n) && n >= 1 && n <= 999;
const ownOk = (o) => !!o && /^c[a-z0-9]{4,20}$/.test(o.id) && typeof o.title === "string" && !!o.title.trim() && sizeOk(o.total);
const ownCollection = (o) => ({ id: o.id, title: o.title, word: o.word === "cromo" ? "cromo" : "carta", store: "colecao-" + o.id, mark: (plain(o.title).replace(/[^A-Z0-9]/g, "") || "COLECAO") + "N" + o.total + "-TROCA", total: o.total, own: true,
  ask: "Escreve números: 5 10 26x2", example: "12 45 77-80", lists: "Repetidas: 12, 45, 77-80\nFaltam: 1-4, 132", copy: "5x2 12 77" });
const ownList = () => { const l = readJson(OWN_KEY, []); return (Array.isArray(l) ? l : []).filter(ownOk); };
const CATALOGUE_KEY = Catalogues.KEY;
let catalogueReadError = "";
function catalogueDefinitions() {
  try { const list = Catalogues.registry(localStorage.getItem(CATALOGUE_KEY)); catalogueReadError = ""; return list; }
  catch (e) { catalogueReadError = e.message || "Não consegui ler os catálogos guardados. Nenhum dado foi alterado."; return []; }
}
const collections = () => [...BUILT_IN, ...ownList().map(ownCollection), ...catalogueDefinitions().map(Catalogues.collection)];
const movesKey = (c) => c.store + "-moves";
const promisesKey = (c) => c.store + "-prometidas";

// The cards of a collection.
const idolosSet = () => ({ ...numberSet([
  { id: "cards", name: "Cartas numeradas", codes: range(1, 252, String) },
  { id: "special", name: "Cartas especiais", codes: ["F1", ...range(1, 9, (n) => "S" + n), ...range(1, 3, (n) => "BV" + n)] },
  { id: "power", name: "Power", codes: [...range(1, 18, (n) => n + "P"), ...range(208, 225, (n) => n + "P")] },
  { id: "auto", name: "Autógrafos", codes: range(1, 13, (n) => "AU-" + n), note: "só se troca por outro autógrafo" }
]), cards: IDOLOS_CARDS });
const setOf = (c) => c.catalogue ? catalogueSet(c) : c.id === "idolos" ? idolosSet() : c.id === "mundial26" ? worldCupSet()
  : numberSet([{ id: "all", name: c.word === "cromo" ? "Todos os cromos" : "Todas as cartas", codes: range(1, c.total, String) }]);

// A link to somebody's collection says which one it is ("&c=mundial26"); links made before that are all Ídolos.
const linkTail = (c) => c.catalogue ? "&c=" + c.id + "&r=" + c.definition.revision : c.id === "idolos" ? "" : c.own ? "&c=outra&t=" + c.total + "&p=" + c.word + "&n=" + encodeURIComponent(c.title) : "&c=" + c.id;
const catalogueLinkRequested = location.hash.startsWith("#ver=") && /^cat_/.test(new URLSearchParams(location.hash.slice(1)).get("c") || "");
function collectionOfLink(hash) {
  const q = new URLSearchParams(hash.slice(1)), id = q.get("c"), total = Number(q.get("t")), title = (q.get("n") || "").trim().slice(0, 40);
  if (/^cat_/.test(id || "")) return collections().find((c) => c.catalogue && c.id === id && String(c.definition.revision) === q.get("r")) || null;
  if (id !== "outra" || !sizeOk(total) || !title) return BUILT_IN.find((x) => x.id === id) || BUILT_IN[0];
  const seen = ownCollection({ id: "vista", title, total, word: q.get("p") });
  return collections().find((x) => x.own && x.mark === seen.mark) || seen;
}
function chosenCollection() {
  // Imported catalogues use local lists and QR, not the family-link service.
  // An unrecognised catalogue link must not be interpreted as an Ídolos view.
  if (CONFIG.sync && location.hash.startsWith("#ver=") && !catalogueLinkRequested) return collectionOfLink(location.hash);
  let id = null; try { id = localStorage.getItem(CHOICE_KEY); } catch (e) {}
  return collections().find((x) => x.id === id) || BUILT_IN[0];
}

// The open collection and its cards.
const COL = chosenCollection(), SET = setOf(COL);
const ALL = SET.sections.flatMap((s) => s.codes);
const ORDER = new Map(ALL.map((c, i) => [c, i]));
const SECTION_OF = new Map(SET.sections.flatMap((s) => s.codes.map((c) => [c, s.id])));
const byOrder = (a, b) => ORDER.get(a) - ORDER.get(b);
const readCodes = SET.readCodes, spell = SET.text;
const writeCodes = (codes) => SET.text(countOf(codes), { times: "x", comma: " " });     // for the boxes of a swap: read back by readCodes
const isAuto = (c) => SET.isAuto ? SET.isAuto(c) : c.startsWith("AU-");
