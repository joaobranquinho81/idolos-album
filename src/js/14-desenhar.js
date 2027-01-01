// ---- Drawing the page from what is saved ----
let gridKey = "";          // what decides which cards are on the page; while it is the same, only their state is updated
let swapShut = {};         // teams closed by hand during a swap
function isFolded(s) {
  if (!SET.grouped) return !!state.folded?.[s.id];
  if (!SWAP) return !state.open?.[s.id];
  return !!swapShut[s.id] || !(state.open?.[s.id] || s.codes.some((c) => freeSpares(c) > 0 || inDeal("get", c) || inDeal("give", c)));
}
function toggleFold(id) {
  const shut = isFolded(SET.sections.find((s) => s.id === id));
  if (SWAP) swapShut[id] = !shut;
  if (SET.grouped) state.open = { ...state.open, [id]: shut }; else state.folded = { ...state.folded, [id]: !shut };
  save(); render();
}
function openTeam(id) {
  if (!state.open?.[id]) { state.open = { ...state.open, [id]: true }; save(); render(); }
  document.querySelector('.sechead[data-fold="' + id + '"]')?.scrollIntoView({ block: "start", behavior: "instant" });
}
const tileOf = (c) => $("sections").querySelector('.slot[data-code="' + CSS.escape(c) + '"]');

// One section: its heading with the ring, and its cards. The state of each is filled in by updateHead and updateTile.
const RING = '<svg class="ring" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="22" fill="none" stroke="var(--line)" stroke-width="5"/><circle cx="26" cy="26" r="22" fill="none" stroke="var(--have2)" stroke-width="5" stroke-linecap="round" transform="rotate(-90 26 26)"/><text x="26" y="30" text-anchor="middle"></text></svg>';
function sectionMarkup(s) {
  const shut = isFolded(s), fold = ' data-fold="' + s.id + '" aria-expanded="' + !shut + '"';
  const head = SET.grouped
    ? '<button type="button" class="sechead team" data-id="' + s.id + '"' + fold + ">" + RING + "<span><strong>" + esc(L(s.name)) + "</strong><small></small></span></button>"
    : '<div class="sechead" data-id="' + s.id + '">' + RING + "<div><h2>" + esc(L(s.name)) + "</h2><small></small></div>" +
      '<button type="button" class="fold"' + fold + ' aria-label="' + (shut ? L("Mostrar ") : L("Esconder ")) + esc(L(s.name)) + '"><i></i></button></div>';
  return head + (shut ? "" : '<div class="grid">' + s.codes.map((c) => '<button type="button" class="slot front-card" data-code="' + esc(c) + '">' + cardMarkup(c, held(c)) + "</button>").join("") + "</div>");
}
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
function updateHead(head) {
  const s = SET.sections.find((x) => x.id === head.dataset.id), done = s.codes.filter((c) => held(c) > 0).length, pct = s.codes.length ? (done === s.codes.length ? 100 : Math.floor((100 * done) / s.codes.length)) : 0;
  head.querySelectorAll("circle")[1].setAttribute("stroke-dasharray", (1.3823 * pct).toFixed(1) + " 200");
  setText(head.querySelector("text"), pct + "%");
  setText(head.querySelector("small"), (s.group ? L("Grupo ") + s.group + " · " : "") + done + " / " + s.codes.length + (s.note ? " · " + L(s.note) : ""));
}
const drawnState = new WeakMap();                          // what each card on the page already shows: only the ones that changed are touched
function updateTile(tile) {
  const c = tile.dataset.code, n = held(c), key = [n, newest.has(c), SWAP && freeSpares(c) > 0, SWAP && inDeal("give", c), SWAP && inDeal("get", c), SWAP, !!VIEW, !!pictureOf(c)].join();
  if (drawnState.get(tile) === key) return;
  drawnState.set(tile, key);
  tile.classList.toggle("have", n > 0);
  tile.classList.toggle("spare", SWAP && freeSpares(c) > 0);
  tile.classList.toggle("ingive", SWAP && inDeal("give", c));
  tile.classList.toggle("inget", SWAP && inDeal("get", c));
  const label = c + (n === 0 ? L(": em falta") : L(": tens") + (n > 1 ? ", " + plural(n - 1, W("repetida"), W("repetidas")) : "") + (newest.has(c) ? W(", nova") : "")) +
    (cardLabel(c) ? " · " + cardLabel(c) : "") + (pictureOf(c) ? L(", com fotografia") : "");
  if (tile.getAttribute("aria-label") !== label) tile.setAttribute("aria-label", label);
  setText(tile.querySelector(".front-state"), n ? L("Tenho") : L("Falta"));
  const minus = tile.querySelector(".minus"), badge = tile.querySelector("b");
  if (n > 0 && !SWAP && !VIEW) { if (!minus) tile.insertAdjacentHTML("afterbegin", '<span class="minus" data-minus="' + esc(c) + L('" role="button" aria-label="') + W("Tirar uma ") + esc(c) + '">−</span>'); }
  else minus?.remove();
  if (n > 1) { if (badge) setText(badge, "×" + n); else tile.insertAdjacentHTML("beforeend", "<b>×" + n + "</b>"); }
  else badge?.remove();
}
function renderAlbum() {
  const box = $("sections"), key = JSON.stringify([SET.sections.map(isFolded), SWAP, !!VIEW, picturesDown, pictureRound]);
  if (key !== gridKey) {
    gridKey = key;
    const help = VIEW ? W("Deixa o dedo em cima de uma carta para a ver.") : SWAP ? "" : (SET.grouped ? (SET.teams ? L("Toca numa seleção para a abrir. ") : L("Toca num clube ou numa secção para abrir. ")) : "") + W("Toca numa carta para juntar uma. Toca no − para tirar uma. Deixa o dedo em cima para a ver.");
    const made = document.createElement("template");        // filled in before it goes on the page: faster on slow phones
    made.innerHTML = '<p class="fronts-help">' + help + "</p>" + SET.sections.map(sectionMarkup).join("");
    made.content.querySelectorAll(".slot").forEach(updateTile);
    box.replaceChildren(made.content);
    document.documentElement.style.scrollPaddingTop = ($("tapbar").offsetHeight + 12) + "px";
  }
  box.classList.toggle("teams", !!SET.grouped);
  box.classList.toggle("swapping", SWAP);
  box.classList.toggle("compact", state.grid === "compact");
  box.querySelectorAll(".sechead").forEach(updateHead);
  box.querySelectorAll(".slot").forEach(updateTile);
}
function renderTop() {
  const have = ALL.filter((c) => held(c) > 0).length, cards = ALL.reduce((n, c) => n + held(c), 0);
  $("count").innerHTML = "<span>" + have + L("</span> <small>de ") + ALL.length + "</small>";
  $("fill").style.width = (100 * have) / ALL.length + "%";
  const total = cards + (cards === 1 ? W(" carta · ") : W(" cartas · "));
  if (promiseReadProblem) { $("subline").innerHTML = total + W("repetidas para trocar por confirmar"); return; }
  const spare = ALL.filter((c) => freeSpares(c) > 0), spares = spare.reduce((n, c) => n + freeSpares(c), 0), promised = ALL.reduce((n, c) => n + Math.min(promisedOf(c), Math.max(0, held(c) - 1)), 0);
  $("subline").innerHTML = total + (spares
    ? '<button type="button" id="sparebtn" aria-expanded="' + $("subline").classList.contains("open") + '" aria-controls="sparepop">' + spares + (spares === 1 ? W(" repetida para trocar") : W(" repetidas para trocar")) + '</button><span id="sparepop" role="tooltip">' +
      spare.map((c) => "<b>" + esc(c) + (freeSpares(c) > 1 ? "<i>×" + freeSpares(c) + "</i>" : "") + "</b>").join("") + "</span>"
    : promised ? "" : W("ainda sem repetidas")) + (promised ? (spares ? " · " : "") + plural(promised, W("prometida"), W("prometidas")) : "");
}
function render() {
  renderTop(); renderAlbum();
  $("gridbtn").textContent = state.grid === "compact" ? W("Cartas grandes") : L("Grelha compacta");
  if (SWAP) { const g = dealCodes("get").length, v = dealCodes("give").length; $("swapcount").textContent = L("Dou ") + v + L(" · Recebo ") + g; $("swapgo").textContent = g + v ? L("Ver a troca") : L("Código QR ou lista"); }
  if (!$("viewer").hidden) viewCount();
  $("bktext").value = copyLine((c) => OWNED[c] || 0); $("bkwa").href = waLink($("bktext").value);
  $("swap").value = swapText(); $("wa").href = waLink($("swap").value); $("lang").value = state.lang;
  renderNeeded(); renderTrade(); renderDeal(); renderPromises();
  if (qrShown || mineShown) renderQr();
  if ($("history").open) renderLog();                       // built only while it can be seen
  document.dispatchEvent(new Event("collectibles-album-rendered"));
}
let renderTimer = null;
function scheduleRender() { clearTimeout(renderTimer); renderTimer = setTimeout(render, 350); }

let logLimit = 20;
// Notes are saved in Portuguese; "10 cartas de fotografias" carries its number.
const noteText = (note) => { const m = /^(\d+) (?:cartas?|cromos?) de fotografias$/.exec(note || ""); return m && LANGUAGE === "en" ? m[1] + L(" de fotografias") : W(note || ""); };
function moveText(m) {
  const add = spell(qty(m.add)), rem = spell(qty(m.remove));
  if (m.type === "swap") return L("Troca: recebi ") + (add || L("nada")) + L(", dei ") + (rem || L("nada"));
  if (m.type === "fix") return L("Acerto automático das contas") + (add ? " · " + add : "");
  const parts = m.type === "restore" ? [L("Cópia reposta"), add && W("juntadas ") + add, rem && W("retiradas ") + rem] : [add && W("Adicionadas ") + add, rem && W("Retiradas ") + rem, m.type !== "taps" && noteText(m.note)];
  return parts.filter(Boolean).join(" · ");
}
function renderLog() {
  const all = (MOVES || []).slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
  $("log").innerHTML = all.slice(0, logLimit).map((m) => '<li class="' + (m.undone ? "undone" : "") + '"><b>' + esc(shortTime(m.at)) + "</b> · " + esc(moveText(m)) +
    (m.undone ? L(' · <span class="muted">desfeito</span>') : m.type === "fix" ? "" : ' <button type="button" class="alt small btn" data-undo="' + esc(m.id) + L('">Desfazer</button>')) + "</li>").join("") +
    (all.length > logLimit ? L('<li><button type="button" class="alt small btn" id="logmore">Mostrar mais antigas (') + (all.length - logLimit) + ")</button></li>" : "") || L('<li class="muted">Ainda não adicionaste nada.</li>');
}
$("log").addEventListener("click", (e) => { if (e.target.id === "logmore") { logLimit += 200; renderLog(); } else if (e.target.dataset.undo) undoMove(e.target.dataset.undo); });
$("history").addEventListener("toggle", () => { if ($("history").open) renderLog(); });
$("gridbtn").addEventListener("click", () => { state.grid = state.grid === "compact" ? "big" : "compact"; save(); render(); });
// The list of spares, opened from the line at the top.
$("subline").addEventListener("click", (e) => { if (e.target.closest("#sparebtn")) $("sparebtn").setAttribute("aria-expanded", String($("subline").classList.toggle("open"))); });
document.addEventListener("click", (e) => { if (!e.target.closest("#subline")) $("subline").classList.remove("open"); });
