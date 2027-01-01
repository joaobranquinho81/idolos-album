// ---- Among friends: this album next to the collections whose link this phone follows. It reads shared copies; it never sends anything new. ----
(() => {
  const list = $("friends-list"), note = $("friends-note"), problem = new Map(), asking = new Map();     // id -> "stopped" | "offline"; id -> the request still out
  const friends = () => (SYNC && !VIEW ? follows().filter((f) => (f.tail || "") === linkTail(COL)) : []);
  const copyOf = (id) => {
    try { const c = JSON.parse(localStorage.getItem("idolos-view-" + id) || "null"); return c && c.owned ? { owned: Object.fromEntries(Object.entries(qty(c.owned)).filter(([k]) => ORDER.has(k))), updated: c.updated } : null; }
    catch (e) { return null; }
  };
  const refresh = (f) => asking.get(f.id) || asking.set(f.id, ask(f).finally(() => asking.delete(f.id))).get(f.id);     // one request per friend at a time
  async function ask(f) {
    try {
      const r = await fetch(SYNC + "/v1/album/" + f.id, { cache: "no-store", signal: giveUp(8000) });
      if (r.status === 404) { problem.delete(f.id); return; }
      const j = r.ok ? await r.json() : null;
      if (!j || typeof j.owned !== "object") { problem.set(f.id, "offline"); return; }
      if (j.owned === null) { problem.set(f.id, "stopped"); try { localStorage.removeItem("idolos-view-" + f.id); } catch (e) {} return; }
      const owned = {}; for (const [x, n] of Object.entries(qty(j.owned))) if (WIRE.has(x)) owned[WIRE.get(x)] = n;
      try { localStorage.setItem("idolos-view-" + f.id, JSON.stringify({ owned, updated: j.updated })); } catch (e) {}
      problem.delete(f.id);
    } catch (e) { problem.set(f.id, "offline"); }
  }
  const codes = (l) => l.slice(0, 40).join(", ") + (l.length > 40 ? L(" e mais ") + (l.length - 40) + (LANGUAGE === "en" ? " more" : "") : "");
  // An autograph is only swapped for another autograph: they enter a swap in pairs, one from each side.
  const paired = (give, get) => { const n = Math.min(give.filter(isAuto).length, get.filter(isAuto).length), keep = (l) => [...l.filter((c) => !isAuto(c)), ...l.filter(isAuto).slice(0, n)]; return [keep(give), keep(get)]; };
  // The proposal carries the album and the two lists, never the name typed on this phone. The collector chooses who receives it.
  const proposal = (give, get) => L("Troca · ") + titleOf(COL) + (give.length ? "\n" + L("Dou-te: ") + codes(give) : "") + (get.length ? "\n" + L("Recebo: ") + codes(get) : "");
  function draw() {
    const total = ALL.length, all = friends(), rows = SYNC && !VIEW ? [{ me: true, name: L("Tu"), n: ALL.filter((c) => held(c) > 0).length }] : [], gone = [], silent = [];
    for (const f of all) {
      const name = L(f.label || "Coleção partilhada"), copy = problem.get(f.id) === "stopped" ? null : copyOf(f.id);
      if (!copy) { if (problem.get(f.id) === "stopped") gone.push(name); else if (problem.get(f.id) === "offline") silent.push(name); continue; }
      const [give, get] = paired(ALL.filter((c) => freeSpares(c) > 0 && !(copy.owned[c] > 0)), ALL.filter((c) => copy.owned[c] > 1 && !held(c)));
      rows.push({ f, name, n: ALL.filter((c) => copy.owned[c] > 0).length, updated: copy.updated, offline: problem.get(f.id) === "offline", give, get });
    }
    rows.sort((a, b) => b.n - a.n || (a.me ? -1 : b.me ? 1 : 0));
    $("friends-album").textContent = rows.length ? titleOf(COL) : "";
    list.innerHTML = rows.map((r, i) => '<li data-friend="' + (r.me ? "me" : esc(r.f.id)) + '"' + (r.me ? ' class="me"' : "") + '><span class="friend-rank">' + (1 + rows.filter((x) => x.n > r.n).length) + '</span><span class="friend-name">' + esc(r.name) +
      '</span><span class="friend-count">' + r.n + L(" de ") + total + '</span><span class="meter" aria-hidden="true"><i style="width:' + (100 * r.n) / total + '%"></i></span>' +
      (r.me ? "" : '<span class="friend-swap">' + L("Dás ") + r.give.length + L(" · recebes ") + r.get.length + '</span><span class="friend-actions">' +
        (r.give.length + r.get.length ? '<a class="wa" href="' + esc(waLink(proposal(r.give, r.get))) + '" target="_blank" rel="noopener noreferrer">' + L("Propor troca") + "</a>" : "") +
        '<button type="button" class="community-button" data-see-friend="' + esc(r.f.id) + '">' + L("Ver o álbum") + '</button></span><small class="friend-when">' +
        (r.offline ? L("Sem resposta do serviço: última cópia de ") : L("Atualizado: ")) + esc(shortTime(r.updated)) + "</small>") + "</li>").join("") +
      gone.map((name) => '<li class="gone">' + esc(name) + L(" deixou de partilhar.") + "</li>").join("") +
      silent.map((name) => '<li class="gone">' + esc(name) + L(": sem resposta do serviço, ainda sem cópia neste telemóvel.") + "</li>").join("");
    note.textContent = !CONFIG.sync ? L("Nesta versão a partilha entre telemóveis está desligada. A tabela de amigos aparece nas versões com partilha.")
      : VIEW ? L("Estás a ver a coleção de outra pessoa. Volta ao teu álbum para veres a tabela.")
      : !SYNC ? L("Os álbuns juntados pela biblioteca ainda não têm link de partilha, por isso ainda não entram na tabela.")
      : rows.length < 2 && !silent.length ? L("Para juntar um amigo, pede-lhe o link da coleção dele (em Ferramentas, Partilhar com a família) e abre-o neste telemóvel.")
      : W("Contam as cartas diferentes de cada coleção partilhada. As trocas possíveis usam só repetidas livres de cada lado.");
  }
  let turn = 0;
  async function show() {
    const mine = ++turn; draw();
    await Promise.all(friends().map(refresh));
    if (mine === turn && !$("community-friends").hidden) draw();
  }
  document.querySelector("[data-community-page=friends]").addEventListener("click", show);
  $("community-open").addEventListener("click", () => { if (!$("community-friends").hidden) show(); });     // opened again on this page: today's numbers
  list.addEventListener("click", (e) => { const f = follows().find((x) => x.id === e.target.dataset?.seeFriend); if (f) location.hash = "ver=" + f.id + (f.tail || ""); });
  document.addEventListener("collectibles-language-change", () => { if (!$("community-friends").hidden) draw(); });
})();
