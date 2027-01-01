// ---- Opening the page ----
// What the person was doing (texts in the boxes, open teams, small cards): kept apart from the album itself.
let state = { lang: LANGUAGE, q: "", friend: "", fm: "spares", dget: "", dgive: "", para: "", addtype: "" };
const save = () => { tryWrite(COL.store, state); };

function openAlbum() {
  try { MOVES = readStoredMoves(); applyMoves(); }
  catch (e) {
    if (e.damaged) showDamaged();
    else say("Este navegador não consegue guardar o teu álbum. Usa a cópia de segurança no Histórico depois de cada alteração.");
    return;
  }
  loadPromises();
  if (!tryWrite("idolos-test", 1)) {                        // the album is shown even when nothing can be written
    say("Este telemóvel não está a deixar guardar (pode estar sem espaço). O álbum aparece, mas as alterações não ficam guardadas.");
    showState("sem gravar"); return;
  }
  localStorage.removeItem("idolos-test");
  canSave = true; showState("guardado neste telemóvel");
  if (MOVES.length) navigator.storage?.persist?.().catch(() => {});      // ask the browser not to clear the album
}
async function openPage() {
  if (!(await recoverPendingCollectionWrite())) {
    canSave = false;
    showState("recuperação pendente");
    say(collectionWriteMessage());
    return;
  }
  // COL/SET were resolved before recovery. Rebuild them from the restored registry and choice.
  if (collectionWriteRecovered) { reloadPage(); return; }
  dressPage();
  const kept = readJson(COL.store, {});
  if (kept && typeof kept === "object") state = { ...state, ...kept };
  state.lang = ["pt", "en"].includes(state.listLang) ? state.listLang : LANGUAGE;      // the first releases saved "pt" without anybody choosing it
  for (const k of ["q", "friend", "dget", "dgive", "addtype"]) $(k).value = state[k] || "";
  $("pastebox").open = !!state.friend;
  const asked = SYNC && location.hash.startsWith("#ver=") ? location.hash.slice(5).split("&")[0] : "", linked = /^[a-f0-9]{24}$/.test(asked);
  const mine = linked && !!shareKey() && (await idOf(shareKey()).catch(() => "")) === asked;
  if (linked && !mine) { startViewer(asked); return; }
  if (mine) history.replaceState(null, "", location.pathname);           // your own link on your own phone: your album
  openAlbum(); render(); loadMyPhotos(); remindCopy(); showFullNotice(); updateAddBar(); renderShare(); renderFollows(); schedulePush();
  if (mine) say("Este link de partilha é o da tua coleção: é para enviares a outra pessoa.");
  else if (asked) say("Este link de partilha não está completo. Pede o link ou o código QR outra vez.");
}

// The bar at the bottom: each button opens its tool; "Trocar" goes to the album, ready to choose cards.
document.querySelector(".dock").addEventListener("click", (e) => {
  const a = e.target.closest("a"); if (!a) return;
  e.preventDefault();
  if (a.hash === "#swapper") { swapMode(true); return; }
  const tool = document.querySelector(a.hash); tool.open = true; tool.scrollIntoView({ block: "start", behavior: "instant" });
  tool.querySelector("input:not([type=file])").focus({ preventScroll: true });
});
// Short messages go away by themselves; the ones about lost or damaged data stay.
let messageTimer = null;
new MutationObserver(() => {
  clearTimeout(messageTimer);
  if ($("live").textContent && !/danificados|não está a deixar guardar|recuperação pendente|volta a abrir|link de partilha|damaged|is not letting|needs recovery|reopen|sharing link/i.test($("live").textContent)) messageTimer = setTimeout(() => say(""), 3500);
}).observe($("live"), { childList: true, characterData: true, subtree: true });
// Leaving: what is not saved yet is saved now.
const leaving = () => { flushTaps(); pushIfPending(); };
addEventListener("pagehide", leaving);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") leaving(); });

startHome();
openPage().finally(() => { if (atHome() && !canSave) enterAlbum(); });      // a warning about the saved data is never behind the entrance
