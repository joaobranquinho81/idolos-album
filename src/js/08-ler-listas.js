// ---- Texts that travel between people: lists of spares and missing cards, swap receipts, backup copies ----
const NEED = /FALT|MISS|NEED|PRECIS|PROCUR|QUERO|WANT|BUSCO/;
const SPARE = /REPET|SPARE|DUPL|TENHO|TROCO|SOBR|HAVE|DISPON/;
// Quoted printed codes may themselves contain words that look like a marker.
// Mask them without changing character offsets used by the copy parser.
const textOutsideCodes = (text) => String(text).replace(/"(?:[^"\\]|\\.)*"/g, (part) => " ".repeat(part.length));
// Text that belongs to another collection is never read as numbers of this one.
function otherCollection(text) {
  if (SET.exactCode?.(String(text).trim())) return "";
  const t = plain(text), marks = [...plain(textOutsideCodes(text)).matchAll(/([A-Z0-9]+)-(?:TROCA|LISTA|COPIA)\b/g)], go = L(" Muda de coleção no título, em cima.");
  if (marks.length) return marks.every((m) => m[1] + "-TROCA" === COL.mark) ? "" : L("Isto é de outra coleção ou revisão.") + go;
  // A whole valid input in the open catalogue wins over title/team guesses.
  // Explicit receipt/list identifiers above still identify their own edition.
  if (SET.acceptsInput?.(text)) return "";
  if (COL.catalogue && /c[oó]pia\s*:/i.test(textOutsideCodes(text))) return L("Esta cópia precisa do identificador e da revisão do catálogo. Usa a mensagem completa ou a cópia completa das coleções.");
  const titled = (c) => { const n = plain(c.title); return /[A-Z]/.test(n) && new RegExp("(^|[^A-Z0-9])" + n.replace(/[^A-Z0-9 ]/g, "\\$&") + "\\s*(·|\\n|$)").test(t); };
  if (titled(COL)) return "";
  const other = collections().find((c) => c.id !== COL.id && titled(c)) || (!SET.grouped && WORLD_CUP_CODE.test(t) && BUILT_IN[1]);   // "POR 15"
  return other ? L("Isto é da coleção ") + titleOf(other) + "." + go : "";
}
// The list inside a QR code. Ídolos keeps the plain text, that any camera can read; the others use one bit per card
// for "missing" and one for "spare", so 980 stickers fit in a small code.
const LIST_MARK = COL.mark.replace(/TROCA$/, "LISTA");
const plainQr = COL.id === "idolos" || !!COL.catalogue;
const bits = (has) => { const b = new Uint8Array(Math.ceil(ALL.length / 8)); ALL.forEach((c, i) => { if (has(c)) b[i >> 3] |= 1 << (i & 7); }); return btoa(String.fromCharCode(...b)); };
const unbits = (s) => { const b = atob(s); return ALL.filter((c, i) => b.charCodeAt(i >> 3) & (1 << (i & 7))); };
const packList = () => {
  // The binary format has no "unknown" bit. Do not encode unavailable promises
  // as an empty spare list; the QR display handles this explicit absence.
  if (typeof loadPromises === "function" && !loadPromises()) return null;
  if (typeof promiseReadProblem !== "undefined" && promiseReadProblem) return null;
  return plainQr ? swapText() : [LIST_MARK, bits((c) => held(c) === 0), bits((c) => freeSpares(c) > 0)].join(" ");
};
function unpackList(text) {
  const m = plainQr ? null : text.trim().match(/^[A-Z0-9]+-LISTA ([\w+/=]+) ([\w+/=]+)$/);
  if (!m) return text;
  try { return W("Repetidas: ") + (SET.ranges(unbits(m[2]), "-") || "-") + "\nFaltam: " + (SET.ranges(unbits(m[1]), "-") || "-"); } catch (e) { return text; }
}
// Somebody's list, as they wrote it: which cards they have to give and which they miss.
function markedListHeader(line) {
  if (line.trim() === COL.title || SET.exactCode?.(line.trim())) return null;
  const normal = line.replace(/^(\s*)(\*{1,2})([^*\r\n]+:)\2(?!\*)/, "$1$3")
    .replace(/^(\s*)(?:os meus|as minhas)\s+(?=repetid[ao]s?(?:\s*\([^)]*\))?\s*:)/i, "$1");
  const header = /^\s*(?:repetid[ao]s?|spares?|duplicates?|faltam|faltas?|missing|needs?)(?:\s*\([^)]*\))?\s*:\s*/i.exec(normal);
  return header ? { normal, prefix: header[0], body: normal.slice(header[0].length) } : null;
}
function readFriend(text, fallback) {
  // In a marked, structured message, everything before the first list header
  // is a preamble, even if a greeting or formatting changed the title. Exact
  // printed codes and all items after the header keep their interpretation.
  // Unmarked input or a marker without a header is left alone.
  const lines = text.split(/\r?\n/), skipped = [];
  if (lines.some((line) => line.trim() === LIST_MARK)) {
    const headers = lines.map(markedListHeader), first = headers.findIndex(Boolean);
    if (first >= 0) {
      // An edited list heading is not harmless preamble when it carries codes.
      // Report it through the existing warning path; do not guess its contents.
      for (const line of lines.slice(0, first)) {
        const raw = line.trim(), title = raw.replace(/^(\*{1,2}|_{1,2}|~|`)(.+)\1$/, "$2");
        if (title === COL.title || SET.exactCode?.(raw)) continue;
        const heading = /(?:^|[\s*_~`>-])(?:repetid[ao]s?|spares?|duplicates?|faltam|faltas?|missing|needs?)(?:\s*\([^)]*\))?[\s*_~`]*:/i.exec(textOutsideCodes(raw));
        if (!heading) continue;
        const body = raw.slice(heading.index + heading[0].length).trim().replace(/^[*_~`]+|[*_~`]+$/g, "").trim();
        if (/\d/.test(body) || readCodes(body).codes.length) skipped.push(raw);
      }
      text = lines.slice(first).map((line, index) => {
        const header = headers[first + index];
        if (!header) return line;
        // These unquoted status phrases are generated by swapText. Quoted printed
        // codes stay literal, including codes whose text is "por confirmar".
        return /^(?:por confirmar|to be confirmed)$/i.test(header.body.trim()) ? header.prefix + "-" : header.normal;
      }).join("\n");
    }
  }
  if (SET.readFriend) {
    const result = SET.readFriend(text, fallback);
    return { ...result, unknown: [...skipped, ...result.unknown] };
  }
  const spares = new Set(), needs = new Set(), unknown = skipped;
  let mode = fallback;
  const parts = text.replace(/n[ãa]o\s+tenho/gi, "faltam").split(new RegExp("\\n|(?=" + NEED.source + "|" + SPARE.source + ")", "i"));   // both lists may come in one line
  for (const raw of parts) {
    const u = raw.toUpperCase(), n = u.search(NEED), s = u.search(SPARE);
    if (n >= 0 || s >= 0) mode = n >= 0 && (s < 0 || n < s) ? "needs" : "spares";
    const r = readCodes(raw);
    r.codes.forEach((c) => (mode === "needs" ? needs : spares).add(c));
    unknown.push(...r.unknown);
  }
  return { spares, needs, unknown };
}
// A swap receipt from the other phone: "Recebes: …" is what you get, "Dás: …" what you give.
function readReceipt(text) {
  if (SET.exactCode?.(String(text).trim())) return null;
  if (!textOutsideCodes(text).includes(COL.mark)) return null;
  const out = { get: [], give: [] };
  for (const raw of text.split("\n")) {
    const side = /^\s*(RECEBES|YOU GET)/i.test(raw) ? "get" : /^\s*(DÁS|DAS|YOU GIVE)/i.test(raw) ? "give" : "";
    if (side) {
      const body = raw.replace(/^[^:]*:/, " ");
      if (/^\s*(?:nada|nothing|none|nenhuma|-)\s*$/i.test(body)) continue;
      const r = readCodes(body, true);
      if (COL.catalogue && (r.unknown.length || r.cut)) return { refuse: L("O recibo contém códigos ou quantidades que não pertencem a este catálogo. Confirma a edição e a revisão nos dois telemóveis.") };
      out[side].push(...r.codes);
    }
  }
  if (COL.catalogue && (out.get.length > 200 || out.give.length > 200)) return { refuse: L("Este recibo é demasiado grande. Divide a troca em entregas de até 200 exemplares de cada lado.") };
  return { get: out.get.slice(0, 200), give: out.give.slice(0, 200) };   // no real swap is bigger; a made-up code cannot flood the page
}
// The same swap already saved on this phone in the last day (the other phone's receipt read back, or read twice).
function swapDone(receipt) {
  const get = countOf(receipt.get), give = countOf(receipt.give), since = Date.now() - 86400000;
  return (MOVES || []).some((m) => m.type === "swap" && !m.undone && Date.parse(m.at) > since && sameCounts(qty(m.add), get) && sameCounts(qty(m.remove), give));
}
function receiptText(add, remove) {
  const pt = state.lang === "pt";
  return [COL.title + (pt ? " · troca feita" : " · swap done"),
    (pt ? "Recebes: " : "You get: ") + (spell(remove) || (pt ? "nada" : "nothing")),
    (pt ? "Dás: " : "You give: ") + (spell(add) || (pt ? "nada" : "nothing")),
    COL.mark].join("\n");
}
// Your own list to send: what you have to swap and what you miss.
function swapText() {
  const pt = state.lang === "pt", none = pt ? inPortuguese("nenhuma") : "none";   // the language of the list, not of the page
  const unknown = typeof promiseReadProblem !== "undefined" && !!promiseReadProblem;
  const spares = ALL.filter((c) => freeSpares(c) > 0), missing = ALL.filter((c) => held(c) === 0);
  const line = (codes) => spell(Object.fromEntries(codes.map((c) => [c, freeSpares(c)])));
  const autos = unknown ? "" : line(spares.filter(isAuto));
  return [COL.title,
    (pt ? inPortuguese("Repetidas: ") : "Spares: ") + (unknown ? (pt ? "por confirmar" : "to be confirmed") : line(spares.filter((c) => !isAuto(c))) || none),
    autos && (pt ? "Autógrafos repetidos (só troco por autógrafo): " : "Spare autographs (swapped only for an autograph): ") + autos,
    (pt ? "Faltam (" : "Missing (") + missing.length + (pt ? " de " : " of ") + ALL.length + "): " + (SET.ranges(missing, "-") || none),
    COL.catalogue || COL.own ? LIST_MARK : ""
  ].filter(Boolean).join("\n");
}
const copyLine = (count) => COL.title + (COL.catalogue ? " · " + COL.mark.replace(/TROCA$/, "COPIA") : "") + " · cópia: " + (SET.text(Object.fromEntries(ALL.map((c) => [c, count(c)])), { times: "x", comma: " " }) || "-");
const looksLikeCopy = (t) => !SET.exactCode?.(String(t).trim()) && /c[oó]pia\s*:/i.test(textOutsideCodes(t));
// Why a pasted text is not a list of new cards ("" when it can be one).
const notNewCards = (t) => SET.exactCode?.(String(t).trim()) ? "" : otherCollection(t) || (textOutsideCodes(t).includes(COL.mark) ? W("Isto é um recibo de troca. Lê o código QR em Trocar, para não juntar cartas a mais.")
  : /(repetidas|faltam|spares|missing)\s*[:(]/i.test(textOutsideCodes(t)) ? W("Isto é uma lista de trocas de outra pessoa. Cola-a em Trocar, para não juntar cartas a mais.") : "");
