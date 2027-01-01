// ---- Typing numbers, team names and players ----
// "por", "Portu", "Brasil": no number yet, so offer to open the team.
function teamsFor(text, r) {
  if (!SET.grouped || r.codes.length || (r.unknown.length && (SET.teams || /\d/.test(text)))) return [];
  const p = plain(text).trim(); if (p.length < 2) return [];
  const said = SET.sections.filter((s) => r.sections.includes(s.id));
  return (said.length ? said : SET.sections.filter((s) => [s.id, plain(s.name), plain(L(s.name)), ...(SET.teams?.[s.id]?.also || [])].some((n) => n.startsWith(p) || n.includes(" " + p)))).slice(0, 6);
}
// "aursnes", "joao mou": cards whose name has a word starting with each piece. Finding never adds anything.
const plainName = (s) => plain(s).replace(/Ø/g, "O");
const NAME_WORDS = Object.entries(SET.cards || {}).map(([c, f]) => [c, plainName(f.name + " " + (ENGLISH[f.name] || "") + (COL.catalogue ? " " + f.club : "")).split(/[^A-Z0-9]+/)]);
function namesFor(text) {
  const pieces = plainName(text).split(/[^A-Z]+/).filter(Boolean);
  if (/\d/.test(text) || !pieces.some((p) => p.length >= 2)) return [];
  return NAME_WORDS.filter(([, words]) => pieces.every((p) => words.some((w) => w.startsWith(p)))).map(([c]) => c).slice(0, 12);
}
const nameChips = (codes) => codes.map((c) => '<button type="button" class="chip ' + (held(c) ? "have" : "need") + '" data-see="' + esc(c) + '"><b>' + esc(c) + "</b>" + esc(nameOf(cardInfo(c))) + " · " + (held(c) > 1 ? plural(held(c) - 1, W("repetida"), W("repetidas")) : held(c) ? L("tens") : L("falta")) + "</button>").join("");

// The box above the album: what it will do is shown while typing; "Juntar" does it.
function quickPreview() {
  const text = $("quickadd").value, r = readCodes(text, true), teams = teamsFor(text, r);
  document.querySelectorAll(".slot.preview").forEach((x) => x.classList.remove("preview"));
  const chip = (kind, c, words) => '<span class="chip ' + kind + '"><b>' + esc(c) + "</b>" + words + "</span>";
  $("quickprev").innerHTML = r.unknown.filter((x) => !namesFor(text).length && !teams.length).map((x) => chip("bad", x, SET.codeLike.test(x) ? L("não existe nesta coleção") : L("não percebi"))).join("") +
    (r.cut ? L('<span class="muted">no máximo 99 de cada vez</span>') : "") +
    Object.entries(countOf(r.codes)).sort((a, b) => byOrder(a[0], b[0])).map(([c, k]) => {
      tileOf(c)?.classList.add("preview");
      return held(c) ? chip("have", c, L("já tens · fica ×") + (held(c) + k)) : chip("newc", c, W("nova") + (k > 1 ? L(" · fica ×") + k : ""));
    }).join("") +
    teams.map((s) => '<button type="button" class="chip" data-team="' + s.id + '"><b>' + esc(L(s.name)) + L("</b>abrir</button>")).join("") + (r.codes.length ? "" : nameChips(namesFor(text)));
  $("quickgo").textContent = r.codes.length ? L("Juntar ") + r.codes.length : L("Juntar");
}
$("quickadd").addEventListener("input", quickPreview);
$("quickprev").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.see) { openViewer(b.dataset.see, b); return; }
  $("quickadd").value = ""; quickPreview(); $("quickadd").blur(); openTeam(b.dataset.team);
});
$("quickform").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("quickadd").value, r = readCodes(text, true);
  if (looksLikeCopy(text)) { $("quickadd").value = ""; quickPreview(); offerRestore(text); return; }
  if (notNewCards(text)) { say(notNewCards(text)); return; }
  if (!r.codes.length && !r.unknown.length && r.sections.length === 1) {   // a whole team name: show it
    $("quickadd").value = ""; quickPreview(); $("quickadd").blur(); openTeam(r.sections[0]); return;
  }
  const found = $("quickprev").querySelectorAll("button");
  if (!r.codes.length && found.length) { if (found.length === 1) found[0].click(); else say("Toca no que procuras."); return; }
  if (!r.codes.length) { say(r.unknown.length ? L("Não são desta coleção: ") + r.unknown.join(", ") : W("Escreve os números das cartas.")); return; }
  if (!canSave) { say("Esta página ainda não consegue guardar."); return; }
  const add = countOf(r.codes);
  await settleTaps();
  try { await saveMove({ type: "typed", add, note: inPortuguese("escritas") }); }
  catch (x) { say("Não ficou guardado. Tenta outra vez."); return; }
  $("quickadd").value = ""; quickPreview();
  say(W("Juntadas: ") + (Object.keys(add).length > 20 ? plural(r.codes.length, W("carta"), W("cartas")) : spell(add)) + (r.cut ? L(" (no máximo 99 de cada vez)") : "") + (r.unknown.length ? L(" · Não são desta coleção: ") + r.unknown.join(", ") : ""));
});

// "Preciso?": numbers or a name, answered at once.
const missingTyped = () => [...new Set(readCodes(state.q).codes)].filter((c) => !held(c));
function renderNeeded() {
  const r = readCodes(state.q), codes = [...new Set(r.codes)], names = codes.length ? [] : namesFor(state.q), need = missingTyped();
  if (names.length) { $("qout").innerHTML = '<div class="chips">' + nameChips(names) + "</div>"; return; }
  if (!codes.length && !r.unknown.length) { $("qout").innerHTML = plain(state.q).trim().length > 2 && SET.cards && !r.sections.length ? L('<p class="sum">Não encontrei esse nome.</p>') : ""; return; }
  const chip = (kind, c, words) => '<span class="chip ' + kind + '"><b>' + esc(c) + "</b>" + words + "</span>";
  $("qout").innerHTML = '<div class="chips">' + codes.map((c) => held(c) ? chip("have", c, L("tens") + (held(c) > 1 ? " · " + plural(held(c) - 1, W("repetida"), W("repetidas")) : "")) : chip("need", c, L("precisas"))).join("") +
    r.unknown.map((x) => chip("unk", x, L("não é desta coleção"))).join("") + "</div>" +
    (codes.length ? '<p class="sum">' + (need.length ? L("Precisas de ") + need.length + W(" destas: ") + esc(need.join(", ")) + "." : W("Não precisas de nenhuma destas.")) + "</p>" : "") +
    (need.length ? W('<div class="row"><button type="button" class="alt small" id="q2get">Pôr estas em “Recebo”</button></div>') : "");
}
$("q").addEventListener("input", () => { state.q = $("q").value; save(); renderNeeded(); });
$("qout").addEventListener("click", (e) => {
  const see = e.target.closest("[data-see]");
  if (see) { openViewer(see.dataset.see, see); return; }
  if (e.target.id !== "q2get") return;
  addToDeal("get", missingTyped()); $("swapper").open = true; $("swapper").scrollIntoView();
});
