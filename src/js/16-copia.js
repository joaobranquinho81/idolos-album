// ---- Backup copy of the open collection, as one line of text for a message; and the reminder to send it ----
const COPY_KEY = MOVES_KEY + "-copy";           // { at, owned } of the last copy sent, and { later } when the reminder was closed
const copyRecord = () => { const r = readJson(COPY_KEY, {}); return r && typeof r === "object" ? r : {}; };
function noteCopy(r) { tryWrite(COPY_KEY, r); $("nag").hidden = true; }
const copyMade = () => { if (!VIEW) noteCopy({ at: Date.now(), owned: positive(Object.fromEntries(ALL.map((c) => [c, held(c)]))) }); };
// Decided only when the page opens, so that the cards never move under a finger.
function remindCopy() {
  const r = copyRecord(), day = 86400000;
  if (!canSave || (r.later && Date.now() - r.later < 3 * day)) return;
  if (!r.owned || typeof r.owned !== "object") {
    if (Object.keys(OWNED).length < 10) return;
    $("nagtext").textContent = L("Guarda uma cópia do teu álbum no WhatsApp");
  } else {
    const d = difference(qty(r.owned), OWNED), n = sumOf(d.add) + sumOf(d.remove);
    if (!(n >= 20 || (n && Date.now() - (r.at || 0) >= 7 * day))) return;
    $("nagtext").textContent = plural(n, L("mudança"), L("mudanças")) + L(" desde a última cópia do álbum");
  }
  $("nag").hidden = false;
}
$("nagwa").addEventListener("click", () => { $("nagwa").href = waLink(copyLine(held)); setTimeout(copyMade, 0); });
$("nagx").addEventListener("click", () => noteCopy({ ...copyRecord(), later: Date.now() }));
$("bkcopy").addEventListener("click", async () => { if (await copyText($("bktext").value, $("bkcopied"))) copyMade(); });
$("bkwa").addEventListener("click", copyMade);

// Restoring: the album becomes exactly the copy. First the differences are shown; then they are confirmed.
let pendingRestore = null;
let restoringCopy = false;
function parseCopy(text) {
  const refuse = otherCollection(text), marks = [...textOutsideCodes(text).matchAll(/c[oó]pia\s*:/gi)];
  if (refuse) return { refuse };
  if (marks.length > 1) return { refuse: L("Há mais de uma cópia neste texto. Cola só uma.") };
  if (!marks.length) return { refuse: text.includes(COL.mark) ? L("Isto é um recibo de troca, não é uma cópia de segurança.")
    : /REPET|FALT|SPARE|MISSING/i.test(text) ? L("Isto é uma lista de trocas, não é uma cópia de segurança.")
    : text.trim() ? L("Isto não é uma cópia de segurança. Uma cópia tem a palavra «cópia:» antes dos números.") : L("Cola aqui a cópia.") };
  const { target, bad } = SET.readCopyBody(text.slice(marks[0].index + marks[0][0].length));
  if (bad.length) return { refuse: L("Não consegui ler: «") + bad.slice(0, 6).join(" ") + (bad.length > 6 ? " …" : "") + L("». Cola só a mensagem da cópia, sem mais texto.") };
  if (!Object.keys(target).length) return { refuse: W("Esta cópia não tem cartas.") };
  const now = positive(Object.fromEntries(ALL.map((c) => [c, held(c)])));
  return { now, target, ...difference(now, target) };
}
function showRestore(changed) {
  const out = $("rstout"), plan = parseCopy($("rsttext").value), size = (o) => sumOf(o) + W(" cartas (") + Object.keys(o).length + L(" diferentes)");
  pendingRestore = null;
  if (plan.refuse) { out.innerHTML = '<p class="err">' + esc(plan.refuse) + "</p>"; return; }
  const more = sumOf(plan.add), less = sumOf(plan.remove);
  if (!more && !less) { out.innerHTML = L('<p class="sum">O álbum já está igual a esta cópia. Não há nada a mudar.</p>'); return; }
  pendingRestore = { ...plan, promisesSnapshot: JSON.stringify(PROMISES) };
  out.innerHTML = '<div class="confirm">' + (changed ? L('<p class="err">O álbum mudou desde que viste as diferenças. Vê outra vez.</p>') : "") +
    L('<p class="sum">Agora: ') + size(plan.now) + L(". Depois de repor: ") + size(plan.target) + ".</p>" +
    (more ? L("<p><b>Juntar ") + more + ":</b> " + esc(spell(plan.add)) + "</p>" : "") +
    (less ? L('<p class="err"><b>Tirar ') + less + ":</b> " + esc(spell(plan.remove)) + "</p>" : "") +
    L('<div class="row"><button type="button" id="rstgo" class="btn gold big">Repor esta cópia</button><button type="button" id="rstno" class="alt">Cancelar</button></div></div>');
}
// A copy pasted where numbers are typed: shown here instead, never added on top.
function offerRestore(text) {
  $("rsttext").value = text; $("history").open = true; showRestore(); $("rsttext").scrollIntoView({ block: "center" });
  say(W("Isto é uma cópia de segurança: confirma em Repor uma cópia, para não somar cartas."));
}
async function restoreCopy() {
  if (!canSave) { say("Esta página ainda não consegue guardar."); return false; }
  const seen = pendingRestore;
  if (!seen || restoringCopy) return false;
  restoringCopy = true;
  try {
    if (!(await settleTaps())) { say("Há cartas por guardar. A cópia não foi reposta. Tenta outra vez."); return false; }
    let plan;
    const saved = await withCollectionWrite(() => {
      if (VIEW || !canSave || pendingRestore !== seen) return false;
      if (Object.keys(TAP).length) { say("Há novos toques por guardar. Revê a cópia antes de a repor."); return false; }
      refreshPromiseState();
      plan = parseCopy($("rsttext").value);
      if (plan.refuse || !sameCounts(plan.add, seen.add) || !sameCounts(plan.remove, seen.remove) || JSON.stringify(PROMISES) !== seen.promisesSnapshot) { showRestore(true); return false; }
      const moves = [...baseMoves(), { type: "restore", add: plan.add, remove: plan.remove, note: "cópia reposta", id: newId(), at: new Date().toISOString(), undone: false }];
      const promises = clampedPromises(PROMISES, plan.target);
      if (!writeAll({ [MOVES_KEY]: JSON.stringify(moves), [PROMISES_KEY]: JSON.stringify(promises) })) return false;
      MOVES = moves; PROMISES = promises; applyMoves();
      return true;
    });
    if (!saved) {
      const message = promiseReadProblem || collectionWriteMessage();
      if (message) { $("rstout").insertAdjacentHTML("afterbegin", '<p class="err">' + esc(L(message)) + '</p>'); say(message); }
      return false;
    }
    schedulePush(); render();
    pendingRestore = null; $("rsttext").value = "";
    $("rstout").innerHTML = L('<p class="sum">Cópia reposta: o álbum tem agora ') + sumOf(plan.target) + W(" cartas (") + Object.keys(plan.target).length + L(" diferentes). Se não era isto, toca em Desfazer no Histórico.</p>");
    return true;
  } finally { restoringCopy = false; }
}
$("rstcheck").addEventListener("click", () => showRestore());
$("rsttext").addEventListener("input", () => { pendingRestore = null; $("rstout").innerHTML = ""; });
$("rstout").addEventListener("click", (e) => {
  if (e.target.id === "rstno") { pendingRestore = null; $("rstout").innerHTML = ""; }
  else if (e.target.id === "rstgo" && pendingRestore) restoreCopy();
});
