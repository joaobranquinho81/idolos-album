// ---- Sharing with another phone: the owner sends a copy with a secret key; others read it with an id made from that key ----
// The family service knows the built-in/numbered sets. Imported catalogues
// keep exact codes in local text/QR; do not coerce those codes into this wire format.
const SYNC = CONFIG.sync && !COL.catalogue && !catalogueLinkRequested ? location.origin : "";
let VIEW = null;               // set when this page shows somebody else's album
const wire = (c) => c.replace(" ", "-"), WIRE = new Map(ALL.map((c) => [wire(c), c]));   // codes as they travel: no spaces
const SHARE_KEY = MOVES_KEY + "-share";
const shareKey = () => { try { return localStorage.getItem(SHARE_KEY) || ""; } catch (e) { return ""; } };
async function idOf(key) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("idolos:" + key));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}
// One copy travels at a time (so an older one can never land on top of a newer one); a copy that fails is sent
// again by itself; nothing is sent when the saved album could not be read; leaving the page sends what is pending.
let pushTimer = null, pushBusy = null, pushAgain = false, pushDirty = false, pushFails = 0, stopping = false;
function schedulePush(ms) { if (!SYNC || !shareKey() || VIEW) return; pushDirty = true; clearTimeout(pushTimer); pushTimer = setTimeout(pushShare, ms == null ? 1500 : ms); }
function pushShare() {
  if (pushBusy) { pushAgain = true; return pushBusy; }
  pushBusy = sendCopy().finally(() => { pushBusy = null; if (pushAgain) { pushAgain = false; schedulePush(0); } });
  return pushBusy;
}
async function sendCopy() {
  const k = shareKey(); if (!SYNC || !k || VIEW || stopping || !MOVES) return;   // MOVES is empty when the saved album could not be read
  clearTimeout(pushTimer);
  const owned = {}; for (const [c, n] of Object.entries(OWNED)) if (n > 0) owned[wire(c)] = Math.min(99, n);
  let ok = false; pushDirty = false;
  try {
    const r = await fetch(SYNC + "/v1/album/" + k, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ owned }), keepalive: true, signal: giveUp(12000) });
    if (r.ok) { ok = true; localStorage.setItem(SHARE_KEY + "-at", (await r.json()).updated); }
  } catch (e) {}
  pushFails = ok ? 0 : pushFails + 1;
  if (!ok && !stopping && shareKey()) schedulePush(Math.min(300000, 3000 * 2 ** Math.min(pushFails - 1, 7)));   // 3 s, 6 s, 12 s … at most 5 min
  renderShare();
}
function giveUp(ms) { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; }
const pushIfPending = () => { if (pushDirty && !pushBusy) pushShare(); };
addEventListener("online", () => schedulePush(0));
async function renderShare() {
  if (!SYNC || VIEW) return;
  $("share").hidden = false;
  const k = shareKey();
  $("sharebtn").textContent = k ? L("Mostrar o link outra vez") : L("Criar o link");
  if (!k || !$("shareout").dataset.open) { $("shareout").innerHTML = ""; return; }
  const link = location.origin + location.pathname + "#ver=" + (await idOf(k)) + linkTail(COL);
  const at = localStorage.getItem(SHARE_KEY + "-at");
  $("shareout").innerHTML = L('<div class="qr on" id="shareqr" role="img" aria-label="Código QR para ver a tua coleção"></div>') +
    L('<p class="sum">No outro telemóvel, abre a câmara e aponta para este código. Ou envia o link.</p>') +
    L('<div class="copy"><textarea id="sharelink" readonly aria-label="Link para ver a tua coleção">') + esc(link) + L('</textarea><button type="button" id="sharecopy">Copiar</button><a class="wa" href="') + esc(waLink(L("Vê a minha coleção ") + titleOf(COL) + L(" (atualiza-se sozinha): ") + link)) + L('" target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a><span id="sharecopied" class="muted" aria-live="polite"></span></div>') +
    '<p class="muted">' + (pushFails ? L("Ainda não foi possível enviar a última alteração. A página tenta outra vez sozinha.") : at ? L("Última atualização enviada: ") + esc(shortTime(at)) + "." : L("A enviar a primeira cópia…")) + '</p>' +
    L('<div class="row"><button type="button" id="sharestop" class="alt">Parar de partilhar</button></div>');
  drawQr(link, $("shareqr"), "");
}
$("sharebtn").addEventListener("click", async () => {
  if (!SYNC) return;
  if (!shareKey()) {
    const b = crypto.getRandomValues(new Uint8Array(32));
    const key = btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    try { localStorage.setItem(SHARE_KEY, key); } catch (e) { say("Este navegador não consegue guardar o código."); return; }
  }
  $("shareout").dataset.open = "1";
  renderShare(); await pushShare(); renderShare();
});
$("shareout").addEventListener("click", async (e) => {
  if (e.target.id === "sharecopy") copyText($("sharelink").value, $("sharecopied"));
  if (e.target.id === "sharestop") {
    const k = shareKey();
    e.target.disabled = true; stopping = true; pushAgain = false; clearTimeout(pushTimer);
    if (pushBusy) await pushBusy.catch(() => {});      // a copy still travelling arrives first, the stop last
    clearTimeout(pushTimer);
    let ok = !k;
    if (k) { try { ok = (await fetch(SYNC + "/v1/album/" + k, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ owned: {}, stopped: true }), signal: giveUp(12000) })).ok; } catch (x) {} }
    stopping = false;
    if (!ok) { say("Não foi possível parar a partilha agora (sem internet?). Continua ligada: tenta outra vez."); renderShare(); return; }
    localStorage.removeItem(SHARE_KEY); localStorage.removeItem(SHARE_KEY + "-at"); delete $("shareout").dataset.open;
    pushDirty = false; pushFails = 0;
    say(W("Deixaste de partilhar. O link antigo já não mostra cartas."));
    renderShare();
  }
});
// viewing someone else's shared collection
const FOLLOW_KEY = "idolos-follows";
const follows = () => { try { return JSON.parse(localStorage.getItem(FOLLOW_KEY) || "[]").filter((f) => f && /^[a-f0-9]{24}$/.test(f.id)); } catch (e) { return []; } };
function saveFollows(list) {
  const keep = list.slice(0, 10);
  try {
    localStorage.setItem(FOLLOW_KEY, JSON.stringify(keep));
    for (const k of Object.keys(localStorage)) { const m = k.match(/^idolos-view-([a-f0-9]{24})$/); if (m && !keep.some((f) => f.id === m[1])) localStorage.removeItem(k); }
  } catch (e) {}
}
function renderFollows() {
  const list = follows();
  $("follows").hidden = !SYNC || VIEW || !list.length;
  $("follows").innerHTML = L("Coleções que segues: ") + list.map((f) => '<button type="button" data-follow="' + esc(f.id) + '">' + esc(L(f.label || "Coleção partilhada")) + '</button><button type="button" class="unfollow" data-unfollow="' + esc(f.id) + L('" aria-label="Deixar de seguir ') + esc(L(f.label || "Coleção partilhada")) + '">×</button>').join("");
}
$("follows").addEventListener("click", (e) => {
  const d = e.target.dataset || {};
  if (d.unfollow) { saveFollows(follows().filter((f) => f.id !== d.unfollow)); renderFollows(); say("Deixaste de seguir essa coleção."); return; }
  if (d.follow) location.hash = "ver=" + d.follow + ((follows().find((f) => f.id === d.follow) || {}).tail || "");
});
addEventListener("hashchange", () => location.reload());
async function pullView() {
  if (!VIEW) return;
  try {
    const r = await fetch(SYNC + "/v1/album/" + VIEW.id, { cache: "no-store" });
    if (r.status === 404) { $("viewwhen").textContent = W("Ainda não há cartas partilhadas neste link."); return; }
    if (!r.ok) { $("viewwhen").textContent = L("O serviço de partilha não respondeu: a mostrar a última cópia") + (VIEW.updated ? " (" + shortTime(VIEW.updated) + ")" : "") + "."; return; }
    const j = await r.json();
    if (!j || typeof j.owned !== "object") throw new Error("bad answer");
    if (j.owned === null) {                            // the owner tapped "Parar de partilhar"
      OWNED = {}; VIEW.updated = "";
      try { localStorage.removeItem("idolos-view-" + VIEW.id); } catch (e) {}
      $("viewwhen").textContent = L("Esta coleção deixou de ser partilhada."); render(); return;
    }
    if (VIEW.shown && j.updated === VIEW.updated) { $("viewwhen").textContent = L("Última alteração: ") + shortTime(j.updated) + "."; return; }
    OWNED = {}; for (const [x, n] of Object.entries(qty(j.owned))) if (WIRE.has(x)) OWNED[WIRE.get(x)] = n;
    VIEW.updated = j.updated;
    try { localStorage.setItem("idolos-view-" + VIEW.id, JSON.stringify({ owned: OWNED, updated: j.updated })); } catch (e) {}
    $("viewwhen").textContent = L("Última alteração: ") + shortTime(j.updated) + ".";
    VIEW.shown = true;
    render();
  } catch (e) { $("viewwhen").textContent = L("Sem internet: a mostrar a última cópia") + (VIEW.updated ? " (" + shortTime(VIEW.updated) + ")" : "") + "."; }
}
function startViewer(id) {
  VIEW = { id, updated: "" };
  document.body.classList.add("viewing");
  $("viewbar").hidden = false;
  const list = follows(); let f = list.find((x) => x.id === id);
  if (!f) { f = { id, label: COL.id === "idolos" ? "Coleção partilhada" : COL.title, tail: linkTail(COL) }; saveFollows([f, ...list]); }
  $("viewname").value = $("who").textContent = L(f.label);
  try { const c = JSON.parse(localStorage.getItem("idolos-view-" + id) || "null"); if (c) { OWNED = Object.fromEntries(Object.entries(qty(c.owned)).filter(([k]) => ORDER.has(k))); VIEW.updated = c.updated; } } catch (e) {}
  MOVES = []; canSave = false;
  showState("só para ver");
  render(); pullView();
  setInterval(() => { if (document.visibilityState === "visible") pullView(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") pullView(); });
}
$("viewname").addEventListener("input", () => { const v = $("viewname").value.trim() || L("Coleção partilhada"); $("who").textContent = v; saveFollows(follows().map((f) => f.id === VIEW.id ? { ...f, label: v } : f)); });
$("viewback").addEventListener("click", () => { history.replaceState(null, "", location.pathname); location.reload(); });
$("viewcopy").addEventListener("click", () => copyText(copyLine(held), $("viewcopied")));
