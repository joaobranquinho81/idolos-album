// ---- Texts that travel between people: lists of spares and missing cards, swap receipts, backup copies ----
const NEED = /FALT|MISS|NEED|PRECIS|PROCUR|QUERO|WANT|BUSCO/;
const SPARE = /REPET|SPARE|DUPL|TENHO|TROCO|SOBR|HAVE|DISPON/;
// Text that belongs to another collection is never read as numbers of this one.
function otherCollection(text) {
  const t = plain(text), mark = t.match(/([A-Z0-9]+)-(?:TROCA|LISTA)\b/), go = " Muda de coleção no título, em cima.";
  if (mark) return mark[1] + "-TROCA" === COL.mark ? "" : "Isto é de outra coleção." + go;
  const titled = (c) => { const n = plain(c.title); return /[A-Z]/.test(n) && new RegExp("(^|[^A-Z0-9])" + n.replace(/[^A-Z0-9 ]/g, "\\$&") + "\\s*(·|\\n|$)").test(t); };
  if (titled(COL)) return "";
  const other = collections().find((c) => c.id !== COL.id && titled(c)) || (!SET.grouped && WORLD_CUP_CODE.test(t) && BUILT_IN[1]);   // "POR 15"
  return other ? "Isto é da coleção " + other.title + "." + go : "";
}
// The list inside a QR code. Ídolos keeps the plain text, that any camera can read; the others use one bit per card
// for "missing" and one for "spare", so 980 stickers fit in a small code.
const LIST_MARK = COL.mark.replace(/TROCA$/, "LISTA");
const plainQr = COL.id === "idolos";
const bits = (has) => { const b = new Uint8Array(Math.ceil(ALL.length / 8)); ALL.forEach((c, i) => { if (has(c)) b[i >> 3] |= 1 << (i & 7); }); return btoa(String.fromCharCode(...b)); };
const unbits = (s) => { const b = atob(s); return ALL.filter((c, i) => b.charCodeAt(i >> 3) & (1 << (i & 7))); };
const packList = () => plainQr ? swapText() : [LIST_MARK, bits((c) => held(c) === 0), bits((c) => freeSpares(c) > 0)].join(" ");
function unpackList(text) {
  const m = plainQr ? null : text.trim().match(/^[A-Z0-9]+-LISTA ([\w+/=]+) ([\w+/=]+)$/);
  if (!m) return text;
  try { return W("Repetidas: ") + (SET.ranges(unbits(m[2]), "-") || "-") + "\nFaltam: " + (SET.ranges(unbits(m[1]), "-") || "-"); } catch (e) { return text; }
}
// Somebody's list, as they wrote it: which cards they have to give and which they miss.
function readFriend(text, fallback) {
  const spares = new Set(), needs = new Set(), unknown = [];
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
  if (!text.includes(COL.mark)) return null;
  const out = { get: [], give: [] };
  for (const raw of text.split("\n")) {
    const side = /^\s*(RECEBES|YOU GET)/i.test(raw) ? "get" : /^\s*(DÁS|DAS|YOU GIVE)/i.test(raw) ? "give" : "";
    if (side) out[side].push(...readCodes(raw.replace(/^[^:]*:/, " "), true).codes);
  }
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
  const pt = state.lang === "pt", none = pt ? W("nenhuma") : "none";
  const spares = ALL.filter((c) => freeSpares(c) > 0), missing = ALL.filter((c) => held(c) === 0);
  const line = (codes) => spell(Object.fromEntries(codes.map((c) => [c, freeSpares(c)])));
  const autos = line(spares.filter(isAuto));
  return [COL.title,
    (pt ? W("Repetidas: ") : "Spares: ") + (line(spares.filter((c) => !isAuto(c))) || none),
    autos && (pt ? "Autógrafos repetidos (só troco por autógrafo): " : "Spare autographs (swapped only for an autograph): ") + autos,
    (pt ? "Faltam (" : "Missing (") + missing.length + (pt ? " de " : " of ") + ALL.length + "): " + (SET.ranges(missing, "-") || none)
  ].filter(Boolean).join("\n");
}
const copyLine = (count) => COL.title + " · cópia: " + (SET.text(Object.fromEntries(ALL.map((c) => [c, count(c)])), { times: "x", comma: " " }) || "-");
const looksLikeCopy = (t) => /c[oó]pia\s*:/i.test(t);
// Why a pasted text is not a list of new cards ("" when it can be one).
const notNewCards = (t) => otherCollection(t) || (t.includes(COL.mark) ? W("Isto é um recibo de troca. Lê o código QR em Trocar, para não juntar cartas a mais.")
  : /(repetidas|faltam|spares|missing)\s*[:(]/i.test(t) ? W("Isto é uma lista de trocas de outra pessoa. Cola-a em Trocar, para não juntar cartas a mais.") : "");
