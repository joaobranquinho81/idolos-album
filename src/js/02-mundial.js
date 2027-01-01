// ---- The World Cup 2026 set: 980 stickers, each identified as printed: team code and number ("POR 5"), plus "00" and "FWC 1-19" ----
// Gives the same things as numberSet (see there), and also: grouped (a list of teams that open one by one) and teams.
// Team -> the names on its stickers, in order. Empty here: a private copy can bring its own list (see construir.py).
const WORLD_CUP_NAMES = Object.freeze({/*NOMES*/});
// Photographs exist only in a copy made with them (docs/COPIA-PRIVADA.md): { version }. The published edition has none and never asks the site for them.
const WORLD_CUP_PICTURES = Object.freeze({/*IMAGENS_MUNDIAL*/});
function worldCupSet() {
  // code, name, group, colours, flag, other ways people write it
  const TEAMS = [
    ["MEX", "México", "A", "#0b6b45 #c8202f", "MX", "MEXICO"], ["RSA", "África do Sul", "A", "#d99a00 #0a6b43", "ZA", "SOUTH AFRICA"], ["KOR", "Coreia do Sul", "A", "#c8202f #1b2f6b", "KR", "COREIA|SOUTH KOREA|KOREA"], ["CZE", "Chéquia", "A", "#b8202c #17407f", "CZ", "REPUBLICA CHECA|CZECH REPUBLIC|CZECHIA"],
    ["CAN", "Canadá", "B", "#c8161d #fff", "CA", "CANADA"], ["BIH", "Bósnia e Herzegovina", "B", "#17408f #e0b000", "BA", "BOSNIA|BOSNIA & HERZEGOVINA|BOSNIA AND HERZEGOVINA"], ["QAT", "Catar", "B", "#7a1538 #fff", "QA", "QATAR"], ["SUI", "Suíça", "B", "#c8161d #fff", "CH", "SWITZERLAND"],
    ["BRA", "Brasil", "C", "#d9a800 #0b7a3e", "BR", "BRAZIL"], ["MAR", "Marrocos", "C", "#a81e2d #0b6b3c", "MA", "MOROCCO"], ["HAI", "Haiti", "C", "#1a3b8b #c8202f", "HT", ""], ["SCO", "Escócia", "C", "#14284f #fff", "", "SCOTLAND"],
    ["USA", "Estados Unidos", "D", "#1c2f5c #b8202c", "US", "EUA|UNITED STATES|ESTADOS UNIDOS DA AMERICA"], ["PAR", "Paraguai", "D", "#c0202c #17408f", "PY", "PARAGUAY"], ["AUS", "Austrália", "D", "#c99700 #0a5a3c", "AU", "AUSTRALIA"], ["TUR", "Turquia", "D", "#c4141f #fff", "TR", "TURKEY|TURKIYE"],
    ["GER", "Alemanha", "E", "#23272c #d9a400", "DE", "ALE|GERMANY"], ["CUW", "Curaçau", "E", "#123c8c #e0b800", "CW", "CURACAO"], ["CIV", "Costa do Marfim", "E", "#d9700a #0b7a45", "CI", "IVORY COAST|COTE D'IVOIRE"], ["ECU", "Equador", "E", "#cf9d00 #1b3f8f", "EC", "ECUADOR"],
    ["NED", "Países Baixos", "F", "#d9600a #1b3f8f", "NL", "HOLANDA|HOL|NETHERLANDS|HOLLAND"], ["JPN", "Japão", "F", "#14307a #c4141f", "JP", "JAPAN"], ["SWE", "Suécia", "F", "#cf9d00 #14508f", "SE", "SWEDEN"], ["TUN", "Tunísia", "F", "#c4141f #fff", "TN", "TUNISIA"],
    ["BEL", "Bélgica", "G", "#b01e28 #d9a400", "BE", "BELGIUM"], ["EGY", "Egito", "G", "#b81e2c #23272c", "EG", "EGIPTO|EGYPT"], ["IRN", "Irão", "G", "#0b7a45 #c4202f", "IR", "IRAN"], ["NZL", "Nova Zelândia", "G", "#23272c #fff", "NZ", "NEW ZEALAND"],
    ["ESP", "Espanha", "H", "#b81722 #d9a400", "ES", "SPAIN"], ["CPV", "Cabo Verde", "H", "#17408f #c4202f", "CV", "CAPE VERDE"], ["KSA", "Arábia Saudita", "H", "#0b6b3c #fff", "SA", "ARABIA|SAUDI ARABIA"], ["URU", "Uruguai", "H", "#2f7fb8 #23272c", "UY", "URUGUAY"],
    ["FRA", "França", "I", "#1b2f6b #c4202f", "FR", "FRANCE"], ["SEN", "Senegal", "I", "#0b7a45 #d9a400", "SN", ""], ["IRQ", "Iraque", "I", "#0b6b3c #23272c", "IQ", "IRAQ"], ["NOR", "Noruega", "I", "#b81e2c #17305f", "NO", "NORWAY"],
    ["ARG", "Argentina", "J", "#3b86bd #1b2f5c", "AR", ""], ["ALG", "Argélia", "J", "#0b7a45 #fff", "DZ", "ALGERIA"], ["AUT", "Áustria", "J", "#c4141f #23272c", "AT", "AUSTRIA"], ["JOR", "Jordânia", "J", "#a81e2d #23272c", "JO", "JORDAN"],
    ["POR", "Portugal", "K", "#b0141e #0b6b3c", "PT", ""], ["COD", "RD Congo", "K", "#1f78b4 #c4202f", "CD", "CONGO|DR CONGO|REPUBLICA DEMOCRATICA DO CONGO"], ["UZB", "Usbequistão", "K", "#17649c #0b7a45", "UZ", "UZBEQUISTAO|UZBEKISTAN"], ["COL", "Colômbia", "K", "#d0a000 #17408f", "CO", "COLOMBIA"],
    ["ENG", "Inglaterra", "L", "#1c2f5c #c4202f", "", "ING|ENGLAND"], ["CRO", "Croácia", "L", "#c4141f #17408f", "HR", "CROATIA"], ["GHA", "Gana", "L", "#23272c #d9a400", "GH", "GHANA"], ["PAN", "Panamá", "L", "#b81e2c #17408f", "PA", "PANAMA"]
  ].map(([code, name, group, colours, flag, also]) => ({ code, name, group, colours, flag, also: also ? also.split("|") : [] }));
  const SECTIONS = [
    { id: "FWC", name: "Especiais do Mundial", group: "", codes: ["00", ...range(1, 19, (n) => "FWC " + n)] },
    ...TEAMS.map((t) => ({ id: t.code, name: t.name, group: t.group, codes: range(1, 20, (n) => t.code + " " + n) }))
  ];
  const ORDER = new Map(SECTIONS.flatMap((s) => s.codes).map((c, i) => [c, i]));
  // ---- Reading typed or pasted codes. The team is written once and holds for the numbers after it: "POR 1 5 10x2 BRA 3" ----
  const TEAM_IDS = new Set(SECTIONS.map((s) => s.id)), IDS = [...TEAM_IDS].join("|");
  const ALIASES = TEAMS.flatMap((t) => [plain(t.name), ...(ENGLISH[t.name] ? [plain(ENGLISH[t.name])] : []), ...t.also].filter((a) => a !== t.code).map((a) => [a, t.code]))
    .concat([["ESPECIAIS DO MUNDIAL", "FWC"], ["ESPECIAIS", "FWC"], ["ESPECIAL", "FWC"]]).sort((a, b) => b[0].length - a[0].length);
  const ALIAS_OF = new Map(ALIASES);
  const ALIAS_RE = new RegExp("(?<![A-Z0-9])(" + ALIASES.map(([a]) => a.replace(/[^A-Z ]/g, "\\$&")).join("|") + ")(?![A-Z])", "g");
  const FLAGS = TEAMS.filter((t) => t.flag).map((t) => [[...t.flag].map((l) => String.fromCodePoint(0x1f1e6 + l.charCodeAt(0) - 65)).join(""), t.code]);
  // Words that may stand between a team and its numbers. Any other word ends the team: "POR 3, Gales 5" never becomes POR 5.
  const LINK = /^(E|AND|OU|OR|MAIS|O|A|OS|AS|N|NO|NR|NUM|NUMERO|NUMEROS|CROMO|CROMOS|REPETID[OA]S?|SPARES?|FALTAM?|FALTA-ME|MISSING|TENHO|NEED|PRECISO|TROCO)$/;
  const TOKENS = new RegExp("(?<![A-Z0-9])(" + IDS + ")(?![A-Z0-9])|(?<![A-Z0-9])(\\d{1,4})(?![A-Z0-9])|(?<![A-Z0-9])([A-Z][A-Z']*)(?![A-Z0-9])", "g");
  function readCodes(line, keepRepeats) {
    const codes = [], unknown = [], teams = [], mention = new Set(); let cut = false;
    const times = (k) => { if (Number(k) > 99) cut = true; return Math.min(99, Number(k)); };
    let t = String(line);
    for (const [f, c] of FLAGS) if (t.includes(f)) t = t.split(f).join(" " + c + " ");
    t = plain(t).replace(/\([^)]*\)/g, " ")
      .replace(/[\u2010-\u2015\u2212]/g, "-").replace(/×/g, "X")
      .replace(/(?:MUNDIAL|WORLD CUP|COPA DO MUNDO)\s*(?:DE\s*)?(?:2026|26)?/g, " ")
      .replace(ALIAS_RE, (m, a) => ALIAS_OF.get(a))
      .replace(new RegExp("(?<![A-Z0-9])(" + IDS + ")[ \\t.\\-:]*(?=\\d)", "g"), "$1 ")                          // POR5, POR-5, POR: 5
      .replace(/(\d)\*(?=\d)/g, "$1X")                                                                          // 5*2
      .split("\n").map((l) => /^\s*-\s+/.test(l) ? l.replace(/(^|\s)-\s+/g, " ") : l.replace(/\d+(?:\s+-\s+\d+){2,}/g, (m) => m.replace(/\s+-\s+/g, " "))).join("\n")   // "- 5 - 12 - 30" is a list
      .replace(new RegExp("(^|[\\s,;])(\\d+)X[ \\t]*(" + IDS + ") (\\d+)(?![\\dX])", "g"), "$1$3 $4X$2")          // 2x POR 5
      .replace(/(^|[\s,;])(\d+)X[ \t]+(\d+)/g, (m, a, x, y) => { unknown.push(x + "x " + y); return a + " "; }) // "2x 15": two of the 15, or fifteen of the 2?
      .replace(/(?<![A-Z0-9])(\d+)[ \t]*X[ \t]*(\d+)(?![A-Z0-9])/g, (m, a, k) => keepRepeats ? (" " + a).repeat(times(k)) + " " : a);
    const toks = [...t.matchAll(TOKENS)].map((m) => ({ team: m[1], num: m[2], word: m[3], i: m.index, end: m.index + m[0].length }));
    if (keepRepeats) unknown.push(...leftovers(t, toks));
    const put = (team, raw) => {
      if (raw === "00" || (team === "FWC" && Number(raw) === 0)) { codes.push("00"); return; }
      const c = team ? team + " " + Number(raw) : "";
      ORDER.has(c) ? codes.push(c) : unknown.push(team ? team + " " + raw : raw);
    };
    let team = "", odd = "";
    for (let k = 0; k < toks.length; k++) {
      const a = toks[k];
      if (a.team) { team = a.team; odd = ""; mention.add(team); continue; }
      if (a.word) { const next = toks[k + 1]; if (next && next.num && !LINK.test(a.word) && /^[\s:.\-#]*$/.test(t.slice(a.end, next.i))) { team = ""; odd = a.word; } continue; }
      if (!team && odd && a.num !== "00") { unknown.push(odd + " " + a.num); continue; }
      let b = toks[k + 1], skip = 1;
      if (b && b.team && b.team === team && toks[k + 2]?.num && /^\s*-\s*$/.test(t.slice(a.end, b.i))) { b = toks[k + 2]; skip = 2; }        // POR 5-POR 9
      else if (!(b && b.num && /^\s*-\s*$/.test(t.slice(a.end, b.i)))) b = null;
      if (b && team && Number(b.num) > Number(a.num)) {
        if (!ORDER.has(team + " " + Number(b.num)) || !(ORDER.has(team + " " + Number(a.num)) || (team === "FWC" && Number(a.num) === 0))) unknown.push(team + " " + a.num + "-" + b.num);
        else for (let n = Number(a.num); n <= Number(b.num); n++) put(team, n === 0 ? "00" : String(n));
        k += skip;
      } else put(team, a.num);
    }
    return { codes, unknown, cut, sections: [...mention] };
  }
  // Quantities written the short way, team by team: "POR 1-3, 5 ×2 · BRA 4". The same text is read back by readCodes.
  function text(counts, { times = " ×", comma = ", ", dash = "-" } = {}) {
    const out = [];
    let id = "", run = null, parts = [];
    const close = () => { if (run) parts.push(run[0] === run[1] ? String(run[0]) : run[0] + dash + run[1]); run = null; };
    const end = () => { close(); if (parts.length) out.push((id === "00" ? "" : id + " ") + parts.join(comma)); parts = []; };
    for (const [c, n] of Object.entries(counts).filter(([c, n]) => n > 0 && ORDER.has(c)).sort((a, b) => ORDER.get(a[0]) - ORDER.get(b[0]))) {
      const [team, num] = c === "00" ? ["00", "00"] : c.split(" "), k = Number(num);
      if (team !== id) { end(); id = team; }
      if (c === "00") { parts.push("00" + (n > 1 ? times + n : "")); continue; }
      if (n > 1) { close(); parts.push(num + times + n); continue; }
      if (run && k === run[1] + 1) { run[1] = k; continue; }
      close(); run = [k, k];
    }
    end();
    return out.join(" · ");
  }
  const ranges = (codes, dash) => text(countOf(codes), { dash });
  // A backup copy is read strictly: anything not understood refuses the whole copy.
  function readCopyBody(body) {
    const target = {}, bad = []; let team = "";
    const t = plain(body).replace(/[\u2010-\u2015\u2212]/g, "-").replace(/×/g, "X").replace(/[*_~`·;,]/g, " ").replace(/\.(?=\s|$)/g, " ").replace(/(\d) X (?=\d)/g, "$1X").replace(new RegExp("(?<![A-Z0-9])(" + IDS + ")(?=\\d)", "g"), "$1 ");
    for (const p of t.split(/\s+/).filter(Boolean)) {
      if (p === "-") continue;
      if (TEAM_IDS.has(p)) { team = p; continue; }
      const m = /^(\d{1,2})(?:-(\d{1,2}))?(?:X(\d{1,4}))?$/.exec(p);
      if (!m || m[3] === "0") { bad.push(p); continue; }
      const from = Number(m[1]), to = m[2] ? Number(m[2]) : from, got = [];
      if (m[1] === "00" && !m[2]) got.push("00"); else for (let n = from; n <= to; n++) got.push(team + " " + n);
      if (!got.length || !got.every((c) => ORDER.has(c))) { bad.push((team ? team + " " : "") + p); continue; }
      for (const c of got) target[c] = (target[c] || 0) + (m[3] ? Number(m[3]) : 1);
    }
    return { target, bad };
  }

  // Optional local photographs, independent of names, quantities and the printed codes.
  const frontBundles = WORLD_CUP_PICTURES.version ? { collection: "mundial26", version: WORLD_CUP_PICTURES.version, base: "assets/wc26-bundles/" } : undefined;
  const named = SECTIONS.flatMap((s) => (WORLD_CUP_NAMES[s.id] || []).map((name, i) => [s.codes[i], { name }]));
  return { sections: SECTIONS, grouped: true, cards: named.length ? Object.fromEntries(named) : undefined, teams: Object.fromEntries(TEAMS.map((t) => [t.code, t])), frontBundles, captions: true, readCodes, text, ranges, readCopyBody, codeLike: /^[A-Z]{2,} \d+(-\d+)?$/ };
}
// A text that starts with a team and a number: only this collection writes codes that way.
const WORLD_CUP_CODE = new RegExp("^\\s*(" + worldCupSet().sections.map((s) => s.id).join("|") + ")[ .:-]*\\d");
