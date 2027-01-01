// ---- The card's window: one card, big, with − and + ----
let vcode = "", opener = null;         // the card shown, and what opened it
function openViewer(c, from) {
  endShot(); vcode = c; opener = from || null;
  $("vimg").alt = W("Carta ") + c + (cardLabel(c) ? " · " + cardLabel(c) : "");
  $("vnone").innerHTML = drawnCard(c); $("vnone").style = cardColours(c);
  showShot(); $("vstat").textContent = "";
  $("viewer").hidden = false; viewCount();
  for (const el of document.body.children) if (el !== $("viewer")) el.inert = true;      // the keyboard stays inside the window
  $("vclose").focus();
  if (!history.state?.idolosCard) history.pushState({ idolosCard: 1 }, "");              // the phone's Back button closes it
}
function showPicture(src) {
  $("vimg").hidden = !src; $("vnone").hidden = !!src;
  if (src) { if ($("vimg").getAttribute("src") !== src) $("vimg").src = src; }
  else $("vimg").removeAttribute("src");
}
// Photographs can arrive after this window opens. Refresh only the current card;
// do not create a history entry, move focus, reopen the window or save quantities.
function refreshViewerPicture() {
  if (!vcode || $("viewer").hidden) return;
  showPicture(pictureOf(vcode));
  viewCount();
}
function viewCount() {
  const c = vcode, n = held(c), who = promisedTo(c);
  $("vcap").textContent = (cardLabel(c) ? cardLabel(c) + " · " : "") + W("Carta ") + c + (n === 0 ? L(" · não tens") : n === 1 ? L(" · tens 1") : L(" · tens ") + n + " (" + (n - 1) + L(" para trocar)")) + (who ? W(" · prometida a ") + who : "");
  $("vn").textContent = "×" + n;
  $("viewer").classList.toggle("front-owned", n > 0);
  $("vminus").disabled = n === 0 || !canSave; $("vplus").disabled = !canSave;
}
async function changeOne(d) {
  const c = vcode;
  if (!(await settleTaps())) { $("vstat").textContent = L("Não ficou guardado. Tenta outra vez."); return; }
  if (d < 0 && isPromised(c)) { $("vstat").textContent = promisedText(c); return; }
  if (d < 0 && held(c) === 0) return;
  try {
    await saveMove({ type: "taps", add: d > 0 ? { [c]: 1 } : {}, remove: d < 0 ? { [c]: 1 } : {}, note: "" });
    $("vstat").textContent = d > 0 ? W("Juntaste uma ") + c + "." : W("Tiraste uma ") + c + L(". Podes desfazer no Histórico.");
  } catch (e) { $("vstat").textContent = L("Não ficou guardado. Tenta outra vez."); }
}
function closeViewer(fromBack) {
  if (fromBack !== true && history.state?.idolosCard) history.back();
  endShot(); showShot(); $("viewer").hidden = true; showPicture("");
  for (const el of document.body.children) el.inert = false;
  clearTimeout(pressTimer); longPressed = false;
  (opener?.isConnected && !opener.closest("#sections") ? opener : tileOf(vcode) || opener)?.focus({ preventScroll: true });     // the hand of cards gets the keyboard back
}
$("vimg").addEventListener("load", () => pictureLoaded($("vimg"), vcode));
$("vimg").addEventListener("error", () => { if (!$("viewer").hidden) pictureFailed($("vimg"), vcode, () => showPicture("")); });
$("vminus").addEventListener("click", () => changeOne(-1));
$("vplus").addEventListener("click", () => changeOne(1));
$("vclose").addEventListener("click", closeViewer);
addEventListener("popstate", () => { if (!$("viewer").hidden) closeViewer(true); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("viewer").hidden) closeViewer(); });
// The finger that opened the window by holding a card must not also press what appears under it.
let pressedInside = false;
$("viewer").addEventListener("pointerdown", () => { pressedInside = true; }, true);
$("viewer").addEventListener("click", (e) => { const ok = pressedInside || e.detail === 0; pressedInside = false; if (!ok) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
$("viewer").addEventListener("click", (e) => { if (e.target.id === "viewer") closeViewer(); });
$("viewer").addEventListener("contextmenu", (e) => e.preventDefault());
