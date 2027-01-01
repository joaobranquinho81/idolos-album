// ---- The opening of the page: the hand of latest cards and the shelf of albums. Both only read; they follow every redraw. ----
// The hand in the header: the last cards that came in, the newest in front. In an album still empty, the first ones to look for, faded.
function handCodes() {
  const out = [], latest = VIEW ? [] : [...(MOVES || [])].filter((m) => !m.undone).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  for (const m of latest) for (const c of Object.keys(m.add || {})) if (held(c) > 0 && SECTION_OF.has(c) && !out.includes(c) && out.push(c) === 3) return out;
  for (const c of ALL) if (out.length < 3 && !out.includes(c) && (VIEW ? held(c) > 0 : !held(c))) out.push(c);
  for (const c of ALL) if (out.length < 3 && !out.includes(c)) out.push(c);
  return out;
}
let handKey = "";
function renderHand() {
  const codes = handCodes(), key = codes.map((c) => c + (held(c) > 0 ? "+" : "-") + pictureOf(c)).join("|");
  if (key === handKey) return;
  handKey = key;
  $("hand").innerHTML = codes.map((c, i) => { const pic = pictureOf(c);
    return '<span class="hand-card' + (held(c) > 0 ? " have" : "") + '" data-hand="' + esc(c) + '" style="--i:' + i + ";" + cardColours(c) + '">' +
      (pic ? '<img src="' + esc(pic) + '" alt="" decoding="async">' : '<span class="front-drawn">' + drawnCard(c) + "</span>") + "</span>"; }).join("");
  const sticker = COL.word === "cromo";             // said whole for each word: the hand is "yours" only in your own album
  $("hand").setAttribute("aria-label", VIEW ? (sticker ? L("Cromos desta coleção") : L("Cartas desta coleção")) : held(codes[0]) > 0 ? (sticker ? L("Os teus últimos cromos") : L("As tuas últimas cartas"))
    : sticker ? L("Os primeiros cromos a procurar") : L("As primeiras cartas a procurar"));
}
$("hand").addEventListener("click", () => { const first = $("hand").querySelector(".hand-card"); if (first) openViewer(first.dataset.hand, $("hand")); });
$("hand").addEventListener("error", (e) => { if (e.target.tagName === "IMG") { const c = e.target.parentElement.dataset.hand; e.target.outerHTML = '<span class="front-drawn">' + drawnCard(c) + "</span>"; } }, true);
// The shelf under the header: every album one tap away. The list of albums and the other albums' counts are read once,
// and again only when an album is added, changed or another tab writes; the open album follows its cards.
let shelfKey = "", shelfCounts = null, shelfList = null;
function refreshShelf() { shelfList = shelfCounts = null; renderShelf(); }
function renderShelf() {
  const list = shelfList ||= collections(); shelfCounts ||= new Map(list.filter((c) => c.id !== COL.id).map((c) => [c.id, progressOf(c)]));
  const rows = list.map((c) => [c, c.id === COL.id ? ALL.filter((x) => held(x) > 0).length : shelfCounts.get(c.id) ?? progressOf(c)]), key = LANGUAGE + rows.map(([c, n]) => [c.id, n, titleOf(c), c.total]).join();
  if (key === shelfKey) return;
  shelfKey = key;
  $("shelf").innerHTML = rows.map(([c, n]) => '<button type="button" class="shelf-album" data-shelf="' + esc(c.id) + '"' + (c.id === COL.id ? ' aria-current="true"' : "") + ' aria-label="' + esc(titleOf(c) + ", " + (n ? n + L(" de ") + c.total : L("começar · ") + c.total)) + '">' + coverMarkup(c) +
    "<span><strong>" + esc(titleOf(c)) + "</strong><small>" + (n ? n + L(" de ") + c.total : L("começar · ") + c.total) + "</small></span></button>").join("");
  const strip = $("shelf").parentElement, open = $("shelf").querySelector("[aria-current]");       // the open album is brought into sight; only the strip moves
  if (open) { const a = open.getBoundingClientRect(), s = strip.getBoundingClientRect(); if (a.left < s.left || a.right > s.right) strip.scrollLeft += a.left - s.left - 2; }
}
window.addEventListener("storage", refreshShelf);
$("shelf").addEventListener("click", (e) => { const b = e.target.closest("[data-shelf]"); if (b && b.dataset.shelf !== COL.id) openCollection(b.dataset.shelf); });
// A cover that does not arrive leaves the drawn one in its place.
document.addEventListener("error", (e) => { if (e.target.matches?.(".cover img")) e.target.remove(); }, true);
document.addEventListener("collectibles-album-rendered", () => { renderHand(); renderShelf(); });
document.addEventListener("collectibles-language-change", () => { shelfKey = handKey = ""; renderHand(); renderShelf(); });
