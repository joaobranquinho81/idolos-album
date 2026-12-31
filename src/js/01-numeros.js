// ---- A set of plain numbers (Ídolos, and the collections added by hand) ----
// Every kind of set gives the same few things, so the rest of the page never asks which kind it has:
//   sections      the parts of the album, each with its codes
//   readCodes     typed or pasted text -> { codes, unknown, cut, sections }
//   text          { code: quantity }   -> text that readCodes and readCopyBody understand
//   ranges        a list of codes      -> short text (1-4, 6-76)
//   readCopyBody  a backup copy        -> { target, bad }, read strictly
//   codeLike      what a code of this set looks like
function numberSet(sections) {
  const order = new Map(sections.flatMap((s) => s.codes).map((c, i) => [c, i]));
  const TOK = /(?<![A-Z0-9À-Ý])(?:(AU|BV|S|F)[\s-]?)?(\d{1,4})(P)?(?![A-Z0-9À-Ý])/g;    // 12, S3, 12P, AU-2
  const codeOf = (pre, n, p) => p ? (pre ? "" : n + "P") : pre === "AU" ? "AU-" + n : pre + n;
  function readCodes(line, keepRepeats) {
    const odd = []; let cut = false;                       // odd: written in a way that could mean two things; never guessed
    const t = line.normalize("NFC").toUpperCase()
      .replace(/\([^)]*\)/g, " ")
      .replace(/[\u2010-\u2015\u2212]/g, "-")
      .replace(/[IÍ]DOLOS\s*\d{4}\s*-\s*\d{2}/g, " ")
      .replace(/(\d)\*(?=\d)/g, "$1X")                                              // 5*2
      .replace(/\b(AU|BV|S|F)[ \t.\-]+(?=\d)/g, (m, a) => a === "AU" ? "AU-" : a)    // AU 3, AU.3, S 3
      .replace(/\bP(?:OWER)?[ \t]*(\d{1,3})(?![\dP])/g, "$1P")                      // P5, P 5, Power 5
      .replace(/(\d)[ \t]+P(?![\wÀ-Ú])/g, "$1P")                                    // 5 P
      .split("\n").map((l) => /^\s*-\s+/.test(l) ? l.replace(/(^|\s)-\s+/g, " ") : l.replace(/\d+P?(?:\s+-\s+\d+P?){2,}/g, (m) => m.replace(/\s+-\s+/g, " "))).join("\n")   // "- 5 - 12 - 30" is a list
      .replace(/(^|[\s,;])(\d+)[X×][ \t]+(\d+P?)/g, (m, a, x, y) => { odd.push(x + "x " + y); return a + " "; })   // "2x 15": two of the 15, or fifteen of the 2?
      .replace(/(\b[A-Z]*-?\d+P?)\s*[X×]\s*(\d+)/g, keepRepeats ? (m, a, k) => { if (Number(k) > 99) cut = true; return (" " + a).repeat(Math.min(99, Number(k))); } : "$1")
      .replace(/(^|\s)\d+\s*[X×](?=\s)/g, "$1");
    const toks = [...t.matchAll(TOK)].map((m) => ({ pre: m[1] || "", n: Number(m[2]), p: !!m[3], raw: m[0].trim(), i: m.index, end: m.index + m[0].length }));
    const codes = [], unknown = [...odd];
    if (keepRepeats) unknown.push(...leftovers(t, toks));
    const one = (tk) => { const c = codeOf(tk.pre, tk.n, tk.p); order.has(c) ? codes.push(c) : unknown.push(tk.raw); };
    for (let k = 0; k < toks.length; k++) {
      const a = toks[k], b = toks[k + 1];
      const joined = b && /^\s*-\s*$/.test(t.slice(a.end, b.i)) && (!a.pre || !b.pre || a.pre === b.pre);
      if (joined && b.n > a.n && b.n - a.n <= 300) {
        const found = range(a.n, b.n, (n) => codeOf(a.pre || b.pre, n, a.p || b.p)).filter((c) => order.has(c));
        found.length ? codes.push(...found) : unknown.push(a.raw + "-" + b.raw);
        k++;
      } else one(a);
    }
    return { codes, unknown, cut, sections: [] };
  }
  const text = (counts, { times = " ×", comma = ", " } = {}) => Object.entries(counts).filter(([c, n]) => n > 0 && order.has(c))
    .sort((a, b) => order.get(a[0]) - order.get(b[0])).map(([c, n]) => c + (n > 1 ? times + n : "")).join(comma);
  function ranges(codes, dash) {
    const out = []; let run = null;
    const close = () => { if (run) out.push(run[0] === run[1] ? String(run[0]) : run[0] + dash + run[1]); run = null; };
    for (const c of codes) {
      const n = /^\d+$/.test(c) ? Number(c) : NaN;
      if (run && n === run[1] + 1) { run[1] = n; continue; }
      close();
      if (Number.isNaN(n)) out.push(c); else run = [n, n];
    }
    close();
    return out.join(", ");
  }
  function readCopyBody(body) {
    const target = {}, bad = [];
    const t = body.normalize("NFC").toUpperCase().replace(/[\u2010-\u2015\u2212]/g, "-").replace(/×/g, "X")
      .replace(/[*_~`]/g, " ").replace(/[.,;]+(?=\s|$)/g, " ").replace(/,/g, " ").replace(/(?<=[0-9P]) X (?=\d)/g, "X");
    for (const piece of t.split(/\s+/).filter((p) => p && p !== "-")) {
      const m = /^(AU-?\d{1,2}|BV\d|S\d|F\d|\d{1,3}P?)(?:X(\d{1,4}))?$/.exec(piece);
      const code = m && m[1].replace(/^AU-?/, "AU-").replace(/^0+(?=\d)/, "");
      if (!m || !order.has(code) || m[2] === "0") { bad.push(piece); continue; }
      target[code] = (target[code] || 0) + (m[2] ? Number(m[2]) : 1);
    }
    return { target, bad };
  }
  return { sections, readCodes, text, ranges, readCopyBody, codeLike: /^(AU-?|BV|S|F)?\d+P?$/i };
}
// Pieces with a digit that no code explains ("carta5", "5a"): said to the person instead of being ignored.
function leftovers(text, tokens) {
  let rest = text;
  for (const k of tokens.slice().reverse()) rest = rest.slice(0, k.i) + " " + rest.slice(k.end);
  return [...rest.matchAll(/[^\s,;:·]*\d[^\s,;:·]*/g)].map((m) => m[0].toLowerCase());
}
