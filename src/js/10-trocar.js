// ---- Swapping. "Dou" and "Recebo" are the two sides of the deal; they are filled by tapping cards in the album, by
// typing, or from the other person's list, and always checked against your album. Nothing changes until it is confirmed. ----
let SWAP = false;               // swap mode: taps in the album fill the deal
let offer = { get: [], give: [] };
let pendingSwap = null;
let confirmingSwap = false;
const BOX = { get: "dget", give: "dgive" };
const dealMemo = {};
function dealCodes(side) {
  const text = state[BOX[side]] || "";
  if (dealMemo[side]?.text !== text) dealMemo[side] = { text, codes: readCodes(text, true).codes };
  return dealMemo[side].codes;
}
const inDeal = (side, c) => dealCodes(side).includes(c);
function dropSwapList() { if (pendingSwap) { pendingSwap = null; $("swapout").innerHTML = ""; } }
function dealChanged() { dropSwapList(); save(); renderDeal(); renderTrade(); }
function setDeal(side, codes) { $(BOX[side]).value = state[BOX[side]] = writeCodes(codes); dealChanged(); }
const addToDeal = (side, codes) => setDeal(side, [...new Set([...dealCodes(side), ...codes])]);
const toggleDeal = (side, c) => setDeal(side, inDeal(side, c) ? dealCodes(side).filter((x) => x !== c) : [...dealCodes(side), c]);
function clearDeal() { state.para = ""; setDeal("get", []); setDeal("give", []); }

function swapMode(on) {
  if (on) flushTaps();
  SWAP = on; swapShut = {}; $("modebtns").hidden = on; $("swapmode").hidden = !on;
  if (on) $("tapbar").scrollIntoView({ block: "start" });
  render();
}
function tapInSwap(c) {
  if (freeSpares(c) > 0 || inDeal("give", c)) toggleDeal("give", c);
  else if (held(c) === 0 || inDeal("get", c)) toggleDeal("get", c);
  else { say(held(c) > 1 ? promisedText(c) : c + W(": só tens uma, não é para trocar.")); return; }
  say(""); render();
}
$("swapoff").addEventListener("click", () => swapMode(false));
$("swapgo").addEventListener("click", () => { swapMode(false); $("swapper").open = true; $("swapper").scrollIntoView({ block: "start" }); });

// What the other person's list offers you.
function renderTrade() {
  for (const m of ["spares", "needs"]) $("fm-" + m).checked = state.fm === m;
  offer = { get: [], give: [] };
  if (!state.friend.trim()) { $("tout").innerHTML = ""; return; }
  const f = readFriend(state.friend, state.fm), autosLast = (a, b) => isAuto(a) - isAuto(b) || byOrder(a, b);
  offer.get = [...f.spares].filter((c) => !held(c)).sort(autosLast);
  offer.give = [...f.needs].filter((c) => freeSpares(c) > 0).sort(autosLast);
  const cards = (codes) => codes.filter((c) => !isAuto(c)).length, fair = Math.min(cards(offer.get), cards(offer.give));
  const note = !f.needs.size ? W("A lista do outro não tem cartas em falta, por isso só aparece o que podes receber.")
    : !cards(offer.get) && !cards(offer.give) ? L("Ainda não há troca possível entre vocês.")
    : L("Troca justa: ") + fair + L(" por ") + fair + W(". Toca nas cartas para as pôr na troca abaixo.");
  const chips = (side) => offer[side].length ? '<div class="chips">' + offer[side].map((c) => '<button type="button" class="chip" data-' + side + '="' + esc(c) + '" aria-pressed="' + inDeal(side, c) + '"><b>' + esc(c) + "</b>" + (isAuto(c) ? L("autógrafo") : "") + "</button>").join("") + "</div>" : W('<p class="muted">Nenhuma</p>');
  $("tout").innerHTML = L('<p class="muted">Lido da lista do outro: ') + plural(f.spares.size, W("repetida"), W("repetidas")) + ", " + f.needs.size + L(" em falta.") +
    (f.unknown.length ? L(" Não são desta coleção: ") + esc(f.unknown.join(", ")) + "." : "") + "</p>" +
    L('<div class="two"><div class="get"><span>Podes receber</span><span class="n">') + offer.get.length + "</span>" + chips("get") + "</div>" +
    L('<div><span>Podes dar</span><span class="n">') + offer.give.length + "</span>" + (f.needs.size ? chips("give") : L('<p class="muted">À espera da lista do que lhe falta</p>')) + "</div></div>" +
    '<p class="sum">' + note + "</p>" + ([...offer.get, ...offer.give].some(isAuto) ? L('<p class="muted">Os autógrafos só se trocam por outro autógrafo.</p>') : "") +
    (offer.get.length || offer.give.length ? W('<div class="row"><button type="button" id="fillall" class="alt">Pôr todas estas na troca</button></div>') : "");
}
$("tout").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "fillall") { addToDeal("get", offer.get); addToDeal("give", offer.give); }
  else if (b.dataset.get) toggleDeal("get", b.dataset.get);
  else if (b.dataset.give) toggleDeal("give", b.dataset.give);
});
$("friend").addEventListener("input", () => {
  const text = $("friend").value;
  if (readReceipt(text) || otherCollection(text) || unpackList(text) !== text) { $("friend").value = state.friend = ""; takeText(text); return; }
  state.friend = text; save(); renderTrade();
});
for (const m of ["spares", "needs"]) $("fm-" + m).addEventListener("change", () => { state.fm = m; save(); renderTrade(); });

// The deal, checked as you type.
function checkDeal() {
  const get = readCodes(state.dget, true), give = readCodes(state.dgive, true), add = countOf(get.codes), remove = countOf(give.codes);
  const errors = [], warns = [], unknown = [...get.unknown, ...give.unknown];
  for (const [c, n] of Object.entries(remove)) {
    const others = promisedOf(c, state.para);
    if (held(c) === 0) errors.push(W("Não tens a ") + c + ".");
    else if (n > held(c)) errors.push(L("Só tens ") + held(c) + W(" da ") + c + ".");
    else if (others && n > held(c) - 1 - others) errors.push(W("A ") + c + W(" está prometida a ") + promisedTo(c, state.para) + ".");
    else if (n === held(c)) warns.push(c);
  }
  if (unknown.length) errors.push(L("Não são desta coleção: ") + unknown.join(", ") + ".");
  const promiseState = JSON.stringify(PROMISES.filter((p) => p.who === state.para).map((p) => [p.code, p.n]).sort());
  return { get, give, add, remove, errors, warns, promiseState, uneven: get.codes.filter(isAuto).length !== give.codes.filter(isAuto).length };
}
function renderDeal() {
  const d = checkDeal(), a = d.get.codes.length, b = d.give.codes.length;
  const chip = (kind, c, n, text) => '<span class="chip ' + kind + '"><b>' + esc(c) + "</b>" + (n > 1 ? "×" + n + " · " : "") + text + "</span>";
  const unknown = (r) => r.unknown.map((x) => chip("unk", x, 1, L("não é desta coleção"))).join("");
  $("dgetout").innerHTML = '<div class="chips">' + Object.entries(d.add).map(([c, n]) => held(c) ? chip("have", c, n, W("já tens, fica repetida")) : chip("need", c, n, "precisas")).join("") + unknown(d.get) + "</div>";
  $("dgiveout").innerHTML = '<div class="chips">' + Object.entries(d.remove).map(([c, n]) =>
    held(c) === 0 ? chip("bad", c, 1, L("não tens")) : n > held(c) ? chip("bad", c, 1, L("só tens ") + held(c)) :
    n === held(c) ? chip("warn", c, n, n > 1 ? L("todos os teus exemplares") : L("o teu único exemplar")) : chip("have", c, n, W("repetida"))).join("") + unknown(d.give) + "</div>";
  $("dealsum").textContent = !a && !b ? "" : (state.para ? L("Troca com ") + state.para + ". " : "") + L("Recebes ") + a + L(", dás ") + b + "." +
    (a !== b && a && b ? W(" Não é uma por uma: confirmem que estão os dois de acordo.") : "") + (d.uneven ? L(" Os autógrafos só se trocam por outro autógrafo.") : "");
  $("doswap").disabled = !a && !b;
}
for (const box of Object.values(BOX)) $(box).addEventListener("input", () => { state[box] = $(box).value; $("swapout").innerHTML = ""; dealChanged(); });
$("clearswap").addEventListener("click", () => { state.friend = $("friend").value = ""; $("swapout").innerHTML = ""; $("qrstatus").textContent = ""; clearDeal(); });

// Hand to hand: every card is ticked before the swap can be confirmed.
function startSwap() {
  pendingSwap = null;
  if (!loadPromises()) {
    $("swapout").innerHTML = '<div class="confirm"><p class="err">' + esc(L(promiseReadProblem)) + '</p></div>';
    say(promiseReadProblem); return;
  }
  const d = checkDeal(), total = d.get.codes.length + d.give.codes.length;
  if (!total) return;
  if (d.errors.length) { $("swapout").innerHTML = '<div class="confirm"><p class="err">' + esc(d.errors.join(" ")) + L("</p><p>Corrige os números acima e tenta outra vez.</p></div>"); return; }
  pendingSwap = d;
  const tiles = (codes, does) => codes.slice().sort(byOrder).map((c) => '<button type="button" class="tile" aria-pressed="false" aria-label="' + esc(does + " " + c) + '">' + esc(c) + "</button>").join("") || L('<p class="muted">Nada</p>');
  $("swapout").innerHTML = W('<div class="confirm"><p class="sum">Entreguem as cartas e marca cada uma quando muda de mãos.</p>') +
    L('<div class="hand"><div class="give"><h4>Dás (') + d.give.codes.length + ')</h4><div class="tiles">' + tiles(d.give.codes, L("Dar")) + "</div></div>" +
    L('<div class="get"><h4>Recebes (') + d.get.codes.length + ')</h4><div class="tiles">' + tiles(d.get.codes, L("Receber")) + "</div></div></div>" +
    (d.warns.length ? L('<p class="err">Vais dar o teu único exemplar de ') + esc(d.warns.join(", ")) + L(": volta a faltar-te.</p>") : "") +
    (d.uneven ? L('<p class="err">Atenção: os autógrafos só se trocam por outro autógrafo.</p>') : "") +
    L('<p class="sum" id="tickn">0 de ') + total + W(" marcadas</p>") +
    L('<div class="row"><button type="button" id="swapyes" class="btn gold big" disabled>Confirmar a troca</button><button type="button" id="swapno" class="alt">Voltar</button></div></div>');
}
function tick(tile) {
  tile.setAttribute("aria-pressed", String(tile.getAttribute("aria-pressed") !== "true"));
  const total = $("swapout").querySelectorAll(".tile").length, n = $("swapout").querySelectorAll('.tile[aria-pressed="true"]').length;
  $("tickn").textContent = n + L(" de ") + total + W(" marcadas") + (n === total ? W(". Todas marcadas.") : "");
  $("swapyes").disabled = n !== total;
}
async function confirmSwap() {
  if (!pendingSwap || confirmingSwap) return false;
  const agreed = pendingSwap, who = state.para;
  confirmingSwap = true;
  try {
    if (!(await settleTaps())) { say("Há cartas por guardar. A troca não foi guardada. Tenta outra vez."); return false; }
    let reviewChanged = false;
    const id = await withCollectionWrite(() => {
      if (VIEW || !canSave) { say("Esta página não consegue guardar."); return false; }
      if (pendingSwap !== agreed || state.para !== who) return false;
      if (Object.keys(TAP).length) { say("Há novos toques por guardar. Confirma a troca outra vez."); return false; }
      refreshPromiseState();
      const now = checkDeal();                              // check saved quantities and promises, even before a storage event arrives
      if (now.errors.length || !sameCounts(now.add, agreed.add) || !sameCounts(now.remove, agreed.remove) ||
        now.warns.join() !== agreed.warns.join() || now.promiseState !== agreed.promiseState) {
        reviewChanged = true; startSwap();
        $("swapout").insertAdjacentHTML("afterbegin", L('<p class="err">O álbum, as prometidas ou a troca mudaram. Vê a lista outra vez.</p>'));
        return false;
      }
      const moveId = newId(), moves = [...baseMoves(), { type: "swap", add: agreed.add, remove: agreed.remove, note: "", id: moveId, at: new Date().toISOString(), undone: false }];
      const promises = who ? remainingPromises(PROMISES, who, agreed.remove) : PROMISES;
      const entries = { [MOVES_KEY]: JSON.stringify(moves) };
      if (who) entries[PROMISES_KEY] = JSON.stringify(promises);
      if (!writeAll(entries)) return false;
      MOVES = moves; PROMISES = promises; applyMoves();
      return moveId;
    });
    if (!id) {
      const message = promiseReadProblem || collectionWriteMessage();
      if (!reviewChanged && message) { $("swapout").insertAdjacentHTML("afterbegin", '<p class="err">' + esc(L(message)) + '</p>'); say(message); }
      return false;
    }
    // The confirmed ledger and promise reduction are both durable before success or a receipt is shown.
    schedulePush(); clearDeal();
    const text = receiptText(agreed.add, agreed.remove);
    $("swapout").innerHTML = L('<div class="done"><p class="sum">Troca feita. O teu álbum está atualizado.</p>') +
      L('<p class="muted">A outra pessoa pode ler este código com a página do álbum dela para atualizar o seu, ou podes enviá-lo por WhatsApp.</p>') +
      L('<div class="qr on" id="qr3" role="img" aria-label="Código QR da troca"></div>') +
      L('<div class="copy"><textarea id="rmsg" readonly aria-label="Mensagem da troca">') + esc(text) + L('</textarea><button type="button" id="rcopy">Copiar</button><a class="wa" href="') + esc(waLink(text)) + L('" target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a>') +
      '<button type="button" class="alt" data-undo="' + esc(id) + L('">Desfazer esta troca</button><span id="rcopied" class="muted" aria-live="polite"></span></div></div>');
    drawQr(text, $("qr3"), L("Lê com a página do álbum no outro telemóvel para o atualizar."));
    render(); return true;
  } finally { confirmingSwap = false; }
}
$("doswap").addEventListener("click", startSwap);
$("swapout").addEventListener("click", async (e) => {
  const tile = e.target.closest(".tile"), undo = e.target.dataset.undo;
  if (tile) tick(tile);
  else if (e.target.id === "swapyes") confirmSwap();
  else if (e.target.id === "swapno") dropSwapList();
  else if (e.target.id === "rcopy") copyText($("rmsg").value, $("rcopied"));
  else if (undo) { await undoMove(undo); if (MOVES.some((m) => m.id === undo && m.undone)) $("swapout").innerHTML = ""; }
});
// Your list to send.
$("lang").addEventListener("change", () => { state.lang = state.listLang = $("lang").value; save(); render(); });
$("copy").addEventListener("click", () => copyText($("swap").value, $("copied")));
