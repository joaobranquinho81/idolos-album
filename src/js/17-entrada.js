// ---- The entrance: every album on one page, before going into one. It only reads. ----
// It shows when the app is opened; a shared link, or a page that reloads itself, goes straight to the album.
const atHome = () => document.body.classList.contains("at-home");
let homeFocus = "", homeCounts = null;
function showHome() {
  homeCounts = null;
  document.body.classList.add("at-home"); $("home").hidden = false;
  renderHome(); window.scrollTo(0, 0);
}
function enterAlbum() {
  enteredAlbum();
  document.body.classList.remove("at-home"); $("home").hidden = true; window.scrollTo(0, 0);
}
function startHome() {
  let entered = false;
  try { entered = !!sessionStorage.getItem(ENTERED_KEY); } catch (e) { /* not readable: the entrance shows */ }
  if (entered || location.hash) return;
  history.replaceState({ home: 1 }, ""); showHome();
}
function renderHome() {
  if (!atHome()) return;
  homeCounts ||= new Map(collections().map((c) => [c.id, progressOf(c)]));
  const count = (c) => (c.id === COL.id ? ALL.filter((x) => held(x) > 0).length : homeCounts.get(c.id) ?? 0), n = count(COL);
  const meter = (c, k) => '<span class="home-meter" aria-hidden="true"><i style="width:' + Math.round((k / c.total) * 100) + '%"></i></span>';
  const said = (c, k) => (k ? k + L(" de ") + c.total : L("começar · ") + c.total);
  $("home").innerHTML = '<div class="home-band"><div class="wrap"><div class="home-top"><h1>' + L("As tuas coleções") + '</h1><button type="button" id="home-lang" class="lang" lang="' + (LANGUAGE === "en" ? "pt" : "en") + '" aria-label="' + esc($("langbtn").getAttribute("aria-label")) + '">' + esc($("langbtn").textContent) + "</button></div>" +
    '<button type="button" id="home-go"><span class="home-hand" aria-hidden="true">' + $("hand").innerHTML + '</span><span class="home-name" id="home-go-name">' + esc(titleOf(COL)) + '</span><span class="home-count"><b>' + n + "</b> " + L("de ") + COL.total + "</span>" + meter(COL, n) + '<span class="home-open">' + (n ? L("Abrir o álbum") : L("Começar o álbum")) + "</span></button></div></div>" +
    '<div class="home-rest"><div class="wrap"><ul class="home-list">' + collections().filter((c) => c.id !== COL.id).map((c) => { const k = count(c);
      return '<li><button type="button" data-home="' + esc(c.id) + '">' + coverMarkup(c) + "<span><strong>" + esc(titleOf(c)) + "</strong><small>" + said(c, k) + "</small>" + meter(c, k) + "</span></button></li>"; }).join("") +
    '</ul><div class="home-more"><button type="button" id="home-library" class="pocket" aria-haspopup="dialog">' + L("Nova coleção") + '</button><button type="button" id="home-community" aria-haspopup="dialog">' + L("Comunidade") + "</button></div></div></div>";
  $("home-library").disabled = $("library-open").disabled; $("home-community").disabled = $("community-open").disabled;
}
function goIn() { history.pushState({ album: 1 }, ""); enterAlbum(); }
$("home").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "home-go") goIn();
  else if (b.dataset.home) { goIn(); openCollection(b.dataset.home); }
  else if (b.id === "home-lang") { $("langbtn").click(); $("home-lang").focus(); }
  else { homeFocus = b.id; $(b.id === "home-library" ? "library-open" : "community-open").click(); }
});
$("homebtn").addEventListener("click", async () => {
  if (canSave && !(await settleTaps())) { say("Há alterações por guardar. Tenta outra vez."); return; }
  if (SWAP) swapMode(false);
  if (backOnItsWay) await backOnItsWay;
  history.pushState({ home: 1 }, ""); showHome(); $("home-go").focus({ preventScroll: true });
});
addEventListener("popstate", () => {
  if (history.state?.home && !atHome()) {
    if (backOnItsWay) history.replaceState({ album: 1 }, "");       // the page's own step after a window closes: stay in the album
    else settleTaps().then(showHome);
  } else if (history.state?.album && atHome()) enterAlbum();
});
document.addEventListener("close", () => { if (atHome() && homeFocus) { const id = homeFocus; homeFocus = ""; setTimeout(() => $(id)?.focus(), 0); } }, true);
document.addEventListener("collectibles-album-rendered", renderHome);
document.addEventListener("collectibles-language-change", renderHome);
window.addEventListener("storage", () => { homeCounts = null; renderHome(); });
