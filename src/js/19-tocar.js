// ---- Tapping cards in the album: a tap adds one, "−" takes one off, holding opens the card's window ----
let lastGone = { code: "", at: 0 };    // card just taken off with "−"
let lastAdd = null;                    // where and when a tap last added a card
let longPressed = false, pressTimer = null;
$("sections").addEventListener("click", (e) => {
  const fold = e.target.closest("[data-fold]"), tile = e.target.closest(".slot");
  if (fold) { toggleFold(fold.dataset.fold); return; }
  if (!tile || VIEW) return;
  if (SWAP) tapInSwap(tile.dataset.code); else tapCard(tile, !!e.target.closest(".minus"), e.clientX, e.clientY);
});
function tapCard(tile, minus, x, y) {
  const c = tile.dataset.code, now = Date.now();
  // "−" appears under a finger that is adding quickly at the corner of a card: the same spot goes on adding
  if (minus && lastAdd && lastAdd.c === c && now - lastAdd.at < 900 && Math.hypot(x - lastAdd.x, y - lastAdd.y) < 12) minus = false;
  if (!canSave) { say(damaged ? DAMAGED : L("Esta página ainda não consegue guardar.")); return; }
  if (!minus && c === lastGone.code && held(c) === 0 && now - lastGone.at < 350) { lastGone.code = ""; return; }      // second half of a double touch on "−"
  if (minus && isPromised(c)) { say(promisedText(c)); return; }
  lastGone = { code: minus && held(c) === 1 ? c : "", at: now };
  lastAdd = !minus && (x || y) ? { c, x, y, at: now } : null;
  if (minus && held(c) === 0) return;
  TAP[c] = (TAP[c] || 0) + (minus ? -1 : 1);
  if (!TAP[c]) delete TAP[c];
  say((minus ? "− " : "+ ") + c + L(" · tens ") + held(c));
  updateTile(tile); scheduleRender(); scheduleFlush();      // the card now, the rest of the page a moment later
}
document.addEventListener("pointerdown", () => { longPressed = false; }, true);
document.addEventListener("click", (e) => { if (longPressed) { longPressed = false; e.stopPropagation(); e.preventDefault(); } }, true);
$("sections").addEventListener("pointerdown", (e) => {
  clearTimeout(pressTimer);
  const tile = e.target.closest(".slot"); if (!tile || SWAP || !e.isPrimary || e.target.closest(".minus")) return;
  pressTimer = setTimeout(() => { longPressed = true; openViewer(tile.dataset.code, tile); }, 550);
});
for (const ev of ["pointerup", "pointerleave", "pointercancel", "pointermove"]) $("sections").addEventListener(ev, (e) => { if (ev !== "pointermove" || Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(pressTimer); });
$("sections").addEventListener("contextmenu", (e) => { if (e.target.closest(".slot")) e.preventDefault(); });
// Enter and Space tap a card; Alt+Enter opens its window, like holding it.
$("sections").addEventListener("keydown", (e) => {
  const tile = e.target.closest(".slot");
  if (tile && e.altKey && e.key === "Enter" && !SWAP) { e.preventDefault(); openViewer(tile.dataset.code, tile); }
});
