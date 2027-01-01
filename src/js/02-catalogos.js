// ---- Imported catalogue definitions and exact printed codes ----
// Pure validation/serialization. No network requests or inventory writes.
// Image references are retained as supplied metadata; this edition does not load them.
const Catalogues = (() => {
  "use strict";
  const say = (text) => (typeof L === "function" ? L(text) : text);         // this part also works on its own
  const KEY = "colecoes-catalogos-v1";
  const MAX_BYTES = 2 * 1024 * 1024, MAX_CARDS = 5000, MAX_CATALOGUES = 100;
  const ID = /^cat_[a-z0-9]{6,48}$/;
  const SECTION_ID = /^[a-z][a-z0-9_-]{0,39}$/;
  const BAD_TEXT = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/;
  const RESERVED_CODES = new Set([...Object.getOwnPropertyNames(Object.prototype), "prototype"].map((s) => s.toLowerCase()));
  const RESERVED_KEYS = new Set(["__proto__", "prototype", "constructor"]);
  const HEADER = /^(repetidas?|repetidos?|spares?|duplicates?|faltam|faltas?|missing|needs?|recebes|you get|dás|das|you give)(?:\s*\([^\r\n)]*\))?\s*:\s*/i;
  const definitions = new WeakMap();

  function freeze(value) {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      Object.values(value).forEach(freeze); Object.freeze(value);
    }
    return value;
  }
  const record = (v) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return false;
    const proto = Object.getPrototypeOf(v);
    return proto === null || Object.getPrototypeOf(proto) === null;
  };
  const fold = (s) => String(s).normalize("NFC").toUpperCase();
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function issue(errors, text) { if (errors.length < 30) errors.push(text); }
  function safeTree(value, errors) {
    let nodes = 0, claim = false;
    function walk(v, depth) {
      if (++nodes > 100000 || depth > 12) { issue(errors, "O ficheiro tem demasiados níveis ou elementos."); return; }
      if (v === null || typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v))) return;
      if (typeof v === "string") { if (v.length > MAX_BYTES) issue(errors, "Há um campo demasiado longo."); return; }
      if (Array.isArray(v)) { v.forEach((x) => walk(x, depth + 1)); return; }
      if (!record(v)) { issue(errors, "O catálogo tem de conter apenas dados JSON."); return; }
      for (const key of Object.keys(v)) {
        if (RESERVED_KEYS.has(key)) { issue(errors, "O ficheiro contém um nome de campo não permitido."); continue; }
        if (/verif|trusted|confirmedofficial/i.test(key)) claim = true;
        const descriptor = Object.getOwnPropertyDescriptor(v, key);
        if (!descriptor || !("value" in descriptor)) { issue(errors, "O catálogo tem de conter apenas dados JSON."); continue; }
        walk(descriptor.value, depth + 1);
      }
    }
    walk(value, 0);
    return claim;
  }
  function text(value, label, errors, max, optional) {
    if (optional && (value === undefined || value === null)) return "";
    if (typeof value !== "string") { issue(errors, label + ": falta texto válido."); return ""; }
    const out = value.trim().normalize("NFC");
    if ((!optional && !out) || out.length > max || BAD_TEXT.test(out)) issue(errors, label + ": usa texto legível, até " + max + " caracteres.");
    return out;
  }
  const printed = (code) => typeof code === "string" && !!code && code.length <= 64 && code.trim() === code && code.normalize("NFC") === code &&
    !BAD_TEXT.test(code) && !/\p{Cf}/u.test(code) && !/[^\S ]/u.test(code) && !/ {2}/.test(code) && !RESERVED_CODES.has(code.toLowerCase());
  function validDay(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
    if (!m) return false;
    const y = +m[1], mo = +m[2], day = +m[3];
    const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    return y >= 1 && mo >= 1 && mo <= 12 && day >= 1 && day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
  }
  function httpsUrl(value) {
    if (typeof value !== "string" || value.length > 2048 || BAD_TEXT.test(value) || value.trim() !== value) return false;
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase();
      return url.protocol === "https:" && !url.username && !url.password && !url.hash &&
        host.includes(".") && !/^\d+(?:\.\d+){3}$/.test(host) && !host.includes(":") &&
        !/(?:^|\.)(?:localhost|local|internal|test|invalid)$/.test(host);
    } catch (_) { return false; }
  }
  function imageUrl(value) {
    if (httpsUrl(value)) return true;
    if (typeof value !== "string") return false;
    if (/^assets\/[a-zA-Z0-9_./-]+$/.test(value) && !value.split("/").some((part) => !part || part === "." || part === "..")) return true;
    const inline = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    return !!(inline && value.length <= 1024 * 1024 && inline[1].length % 4 === 0);
  }

  function validate(input) {
    const errors = [], warnings = [];
    const verificationClaim = safeTree(input, errors);
    if (!record(input)) issue(errors, "Escolhe um catálogo JSON com os campos do modelo.");
    if (errors.length) return { ok: false, value: null, errors, warnings };
    if (input.schemaVersion !== 1) issue(errors, "Esta versão do formato ainda não é suportada. Usa o modelo da aplicação.");
    if (typeof input.id !== "string" || !ID.test(input.id)) issue(errors, "O identificador tem de começar por cat_ e ter 6 a 48 letras minúsculas ou algarismos a seguir.");
    if (!Number.isSafeInteger(input.revision) || input.revision < 1 || input.revision > 1000000000) issue(errors, "A revisão tem de ser um número inteiro positivo.");
    const value = {
      schemaVersion: 1, id: input.id, revision: input.revision,
      title: text(input.title, "Título", errors, 100),
      word: input.word === "carta" ? "carta" : input.word === "cromo" ? "cromo" : "",
      publisher: text(input.publisher, "Editora", errors, 100),
      season: text(input.season, "Época", errors, 60),
      edition: text(input.edition, "Edição", errors, 100),
      market: text(input.market, "Mercado", errors, 60),
      release: { precision: "unknown", value: null },
      source: { label: "", url: null, recordedOn: null }, sections: [], cards: []
    };
    if (!value.word) issue(errors, "Indica se a coleção usa carta ou cromo.");
    if (!record(input.release) || !["unknown", "year", "month", "day"].includes(input.release.precision)) {
      issue(errors, "Indica a precisão da data de lançamento: desconhecida, ano, mês ou dia.");
    } else {
      const r = input.release, v = r.value;
      const good = r.precision === "unknown" ? v === null : r.precision === "year" ? typeof v === "string" && /^(?!0000)\d{4}$/.test(v) :
        r.precision === "month" ? typeof v === "string" && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(v) : validDay(v);
      if (!good) issue(errors, "A data de lançamento não corresponde à precisão indicada.");
      else value.release = { precision: r.precision, value: v };
    }
    if (!record(input.source)) issue(errors, "Indica a fonte do catálogo, mesmo que seja um documento sem ligação.");
    else {
      value.source.label = text(input.source.label, "Fonte", errors, 200);
      if (input.source.url != null) {
        if (!httpsUrl(input.source.url)) issue(errors, "A ligação da fonte tem de ser HTTPS pública, sem credenciais.");
        else value.source.url = input.source.url;
      }
      if (input.source.recordedOn != null) {
        if (!validDay(input.source.recordedOn)) issue(errors, "A data indicada pela fonte tem de usar AAAA-MM-DD e ser válida.");
        else value.source.recordedOn = input.source.recordedOn;
      }
    }
    if (!Array.isArray(input.sections) || !input.sections.length || input.sections.length > 100) issue(errors, "Inclui entre 1 e 100 secções.");
    const sections = new Map();
    for (const s of Array.isArray(input.sections) ? input.sections.slice(0, 101) : []) {
      if (!record(s)) { issue(errors, "Cada secção tem de ter identificador, nome e tipo."); continue; }
      if (typeof s.id !== "string" || !SECTION_ID.test(s.id) || RESERVED_CODES.has(s.id.toLowerCase())) { issue(errors, "Há uma secção com identificador inválido."); continue; }
      if (sections.has(s.id)) { issue(errors, "A secção " + s.id + " aparece mais de uma vez."); continue; }
      if (!["base", "optional"].includes(s.kind)) issue(errors, "A secção " + s.id + " precisa do tipo base ou optional.");
      const section = { id: s.id, name: text(s.name, "Nome da secção", errors, 100), kind: s.kind };
      sections.set(s.id, section); value.sections.push(section);
    }
    if (!Array.isArray(input.cards) || !input.cards.length || input.cards.length > MAX_CARDS) issue(errors, "Inclui entre 1 e " + MAX_CARDS + " códigos de cartas ou cromos.");
    const codes = new Set(), usage = new Map(), aliases = new Map(), halves = [];
    for (const c of Array.isArray(input.cards) ? input.cards.slice(0, MAX_CARDS + 1) : []) {
      if (!record(c)) { issue(errors, "Cada carta precisa de código e secção."); continue; }
      const code = c.code;
      if (!printed(code)) {
        issue(errors, "Há um código inválido: usa o texto impresso, sem espaços repetidos, caracteres ocultos ou nomes reservados."); continue;
      }
      if (codes.has(code)) { issue(errors, "O código «" + code + "» aparece mais de uma vez."); continue; }
      codes.add(code);
      if (c.aliases !== undefined) halves.push([code, c.aliases]);
      const alias = fold(code); aliases.set(alias, (aliases.get(alias) || 0) + 1);
      if (!sections.has(c.section)) issue(errors, "O código «" + code + "» indica uma secção que não existe.");
      usage.set(c.section, (usage.get(c.section) || 0) + 1);
      const image = { status: "none", url: null };
      if (c.image !== undefined && !record(c.image)) issue(errors, "A imagem de «" + code + "» precisa de estado e ligação.");
      else if (record(c.image)) {
        if (!["none", "pending", "provided"].includes(c.image.status)) issue(errors, "O estado da imagem de «" + code + "» não é reconhecido.");
        else image.status = c.image.status;
        if (image.status === "provided") {
          if (!imageUrl(c.image.url)) issue(errors, "A imagem de «" + code + "» precisa de uma ligação HTTPS pública, ficheiro assets/ ou imagem PNG/JPEG/WebP incorporada.");
          else image.url = c.image.url;
        } else if (c.image.url != null) issue(errors, "Uma imagem sem disponibilidade indicada não pode incluir uma ligação.");
      }
      value.cards.push({ code, section: c.section, name: text(c.name, "Nome da carta", errors, 160, true), club: text(c.club, "Equipa ou assunto", errors, 120, true), image });
    }
    // A sticker that fills two places is one card with two printed halves ("678a" and "746a"): each half is another name for it, and of nothing else.
    const byCode = new Map(value.cards.map((c) => [c.code, c]));
    for (const [code, names] of halves) {
      if (!Array.isArray(names) || !names.length || names.length > 4 || !names.every(printed)) { issue(errors, "O código «" + code + "» tem outros nomes que não são válidos: usa de 1 a 4 códigos impressos."); continue; }
      const taken = names.find((n) => { const f = fold(n), used = aliases.has(f); aliases.set(f, 1); return used; });
      if (taken) issue(errors, "O código «" + code + "» tem outro nome, «" + taken + "», que já está usado nesta coleção.");
      else byCode.get(code).aliases = names.slice();
    }
    for (const section of value.sections) if (!usage.get(section.id)) issue(errors, "A secção «" + section.name + "» não tem códigos.");
    if (!value.sections.some((s) => s.kind === "base" && usage.get(s.id))) issue(errors, "Indica pelo menos um código da coleção base.");
    if ([...aliases.values()].some((n) => n > 1)) warnings.push("Alguns códigos distinguem maiúsculas de minúsculas. Nesses casos, escreve o código exatamente como está no catálogo.");
    if (value.cards.some((c) => /[;"\\]|\s[x×*]\d/i.test(c.code))) warnings.push("Há códigos com separadores. Usa o formato entre aspas que a aplicação mostra nas listas.");
    if (verificationClaim) warnings.push("O ficheiro contém uma declaração de verificação. Essa declaração não foi verificada pela aplicação.");
    warnings.push("Fonte, data e imagens são informações fornecidas pelo ficheiro; a aplicação ainda não as verificou.");
    return { ok: !errors.length, value: errors.length ? null : freeze(value), errors, warnings };
  }

  function parse(raw) {
    if (typeof raw !== "string" || new TextEncoder().encode(raw).length > MAX_BYTES) return { ok: false, value: null, errors: ["O ficheiro é demasiado grande. O limite é 2 MB."], warnings: [] };
    try { return validate(JSON.parse(raw)); }
    catch (_) { return { ok: false, value: null, errors: ["Não consegui ler este JSON. Usa o modelo e verifica as aspas e vírgulas."], warnings: [] }; }
  }
  function registry(raw) {
    let input;
    try { input = raw == null || raw === "" ? [] : JSON.parse(raw); }
    catch (_) { throw new Error("Os catálogos guardados não podem ser lidos. Guarda uma cópia antes de tentar recuperar os dados."); }
    if (!Array.isArray(input) || input.length > MAX_CATALOGUES) throw new Error("A lista de catálogos guardada não tem um formato válido.");
    const out = [], seen = new Set();
    for (const entry of input) {
      const checked = validate(entry);
      if (!checked.ok || seen.has(checked.value.id)) throw new Error("Há um catálogo guardado inválido ou repetido. Não foi substituído nenhum dado.");
      seen.add(checked.value.id); out.push(checked.value);
    }
    return out;
  }
  const list = (storage) => registry((storage || globalThis.localStorage).getItem(KEY));
  const find = (id, items) => (Array.isArray(items) ? items : []).find((item) => item && item.id === id) || null;
  const identity = (d) => JSON.stringify([d.publisher, d.season, d.edition, d.market]);
  const sameIdentity = (a, b) => !!a && !!b && identity(a) === identity(b);

  function collection(input) {
    if (definitions.has(input)) return definitions.get(input);
    const checked = validate(input);
    if (!checked.ok) throw new Error(checked.errors[0]);
    const d = checked.value;
    const sections = d.sections.map((s) => ({ id: s.id, name: s.name, codes: d.cards.filter((c) => c.section === s.id).map((c) => c.code), optional: s.kind === "optional" }));
    const codes = sections.flatMap((s) => s.codes), fronts = Object.create(null);
    for (const card of d.cards) fronts[card.code] = { name: card.name, club: card.club, file: card.image.url, readiness: card.image.status };
    const baseTotal = sections.filter((s) => !s.optional).reduce((n, s) => n + s.codes.length, 0), optionalTotal = codes.length - baseTotal;
    const example = codes.slice(0, 3).map((c) => JSON.stringify(c)).join("; ");
    const col = freeze({ id: d.id, title: d.title, word: d.word, store: "colecao-" + d.id,
      mark: "CAT" + d.id.slice(4).toUpperCase() + "R" + d.revision + "-TROCA",
      total: codes.length, baseTotal, optionalTotal, catalogue: true, definition: d, codes, sections, fronts,
      ask: "Códigos: " + example, example, lists: "Repetidas: " + example + "\nFaltam: " + example, copy: example });
    if (input && typeof input === "object") definitions.set(input, col);
    definitions.set(d, col);
    return col;
  }

  function plan(input, items, reservedIds) {
    const checked = validate(input);
    if (!checked.ok) return { ...checked, action: "invalid", old: null, diff: null };
    const d = checked.value, errors = [], old = find(d.id, items);
    if ((reservedIds || []).includes(d.id)) issue(errors, "Este identificador já pertence a outra coleção e não pode ser substituído.");
    const titleKey = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toUpperCase();
    const similarEditions = (items || []).filter((x) => x.id !== d.id && sameIdentity(x, d));
    const duplicateEdition = similarEditions.find((x) => titleKey(x.title) === titleKey(d.title));
    if (duplicateEdition) issue(errors, "Esta edição já está guardada com outro identificador. Usa o ficheiro dessa coleção para a atualizar.");
    else if (similarEditions.length) checked.warnings.push("Há outra coleção com a mesma editora, época, edição e mercado. Confirma que este título é uma coleção diferente.");
    if (!old && (items || []).length >= MAX_CATALOGUES) issue(errors, "Já atingiste o limite de " + MAX_CATALOGUES + " catálogos neste telemóvel.");
    const diff = { addedCodes: [], changedNames: [], changedImages: [], addedSections: [], before: old ? collection(old).total : 0, after: collection(d).total };
    if (old) {
      if (same(old, d) && !errors.length) return { ok: true, value: d, errors: [], warnings: checked.warnings, action: "duplicate", old, diff };
      if (!sameIdentity(old, d)) issue(errors, "O mesmo identificador não pode passar para outra editora, época, edição ou mercado.");
      if (d.revision <= old.revision) issue(errors, "Uma atualização precisa de uma revisão superior à que já está guardada.");
      const nextCards = new Map(d.cards.map((c) => [c.code, c])), nextSections = new Map(d.sections.map((s) => [s.id, s]));
      for (const before of old.sections) {
        const after = nextSections.get(before.id);
        if (!after || after.kind !== before.kind) issue(errors, "A atualização não pode remover uma secção nem trocar base por opcionais.");
      }
      for (const before of old.cards) {
        const after = nextCards.get(before.code);
        if (!after) { issue(errors, "A atualização remove o código «" + before.code + "». Mantém todos os códigos já guardados."); continue; }
        if (after.section !== before.section) issue(errors, "A atualização muda a secção do código «" + before.code + "». A identidade anterior tem de ser preservada.");
        if ((before.aliases || []).some((n) => !(after.aliases || []).includes(n))) issue(errors, "A atualização muda os outros nomes do código «" + before.code + "». Mantém os que já estão guardados.");
        if (after.name !== before.name || after.club !== before.club) diff.changedNames.push(before.code);
        if (!same(after.image, before.image)) diff.changedImages.push(before.code);
      }
    }
    const oldCodes = new Set(old ? old.cards.map((c) => c.code) : []), oldSections = new Set(old ? old.sections.map((s) => s.id) : []);
    diff.addedCodes = d.cards.filter((c) => !oldCodes.has(c.code)).map((c) => c.code);
    diff.addedSections = d.sections.filter((s) => !oldSections.has(s.id)).map((s) => s.id);
    return { ok: !errors.length, value: d, errors, warnings: checked.warnings, action: errors.length ? "conflict" : old ? "update" : "add", old, diff };
  }

  const readers = new WeakMap();
  function reader(col) {
    if (readers.has(col)) return readers.get(col);
    const exact = new Set(col.codes), aliases = new Map();
    for (const code of col.codes) { const f = fold(code); aliases.set(f, aliases.has(f) ? null : code); }
    for (const card of col.definition.cards) for (const name of card.aliases || []) aliases.set(fold(name), card.code);
    const resolve = (raw) => exact.has(raw) ? raw : aliases.get(fold(raw)) || null;
    const r = { exact, resolve }; readers.set(col, r); return r;
  }
  function resolveCode(col, raw) {
    return typeof raw === "string" ? reader(col).resolve(raw.trim()) : null;
  }

  // Interpret natural lists against this collection's dictionary. A space or
  // comma is a separator only if the complete input has one interpretation.
  // Keeping at most two paths proves ambiguity without enumerating all ways
  // of splitting overlapping printed codes such as "A", "A B" and "B C".
  function naturalEntries(col, input) {
    const part = input.normalize("NFC"), r = reader(col), size = part.length;
    const paths = new Uint8Array(size + 1), previous = new Map();
    const skip = (at) => { while (at < size && /[\s,]/u.test(part[at])) at++; return at; };
    const begin = skip(0); paths[begin] = 1;
    for (let at = begin; at < size; at++) {
      if (!paths[at]) continue;
      const edges = new Set();
      const add = (code, count, end) => {
        if (end < size && !/[\s,]/u.test(part[end])) return;
        const next = skip(end), key = JSON.stringify([code, count, next]);
        if (edges.has(key)) return;
        edges.add(key);
        if (!paths[next]) previous.set(next, { at, code, count });
        paths[next] = Math.min(2, paths[next] + paths[at]);
      };
      const finish = (code, end) => {
        add(code, 1, end);
        const quantity = /^\s*[x×*]\s*(\d+)(?=$|[\s,])/iu.exec(part.slice(end));
        if (quantity) add(code, Number(quantity[1]), end + quantity[0].length);
      };
      if (part[at] === '"') {
        const quoted = /^"(?:[^"\\]|\\.)*"/u.exec(part.slice(at));
        if (quoted) {
          try {
            const code = r.resolve(JSON.parse(quoted[0]));
            if (code) finish(code, at + quoted[0].length);
          } catch (_) {}
        }
        continue;
      }
      for (let end = at + 1; end <= Math.min(size, at + 64); end++) {
        const code = r.resolve(part.slice(at, end));
        if (code) finish(code, end);
      }
    }
    if (paths[size] !== 1) return { entries: [], ambiguous: paths[size] > 1 };
    const result = [];
    for (let at = size; at !== begin;) {
      const step = previous.get(at);
      if (!step) return { entries: [], ambiguous: false };
      result.push({ code: step.code, count: step.count }); at = step.at;
      if (result.length > MAX_CARDS * 2) return { entries: [], ambiguous: false };
    }
    return { entries: result.reverse(), ambiguous: false };
  }
  function entries(col, input, maximum) {
    const raw = String(input || "").trim(), r = reader(col), out = [], unknown = []; let cut = false;
    const put = (rawCode, count) => {
      const code = typeof rawCode === "string" ? r.resolve(rawCode) : null;
      if (!code || !Number.isSafeInteger(count) || count < 1 || count > 9999) { unknown.push(String(rawCode)); return; }
      if (count > maximum) cut = true;
      out.push({ code, count: Math.min(maximum, count) });
    };
    if (!raw) return { entries: out, unknown, cut };
    if (raw.length > MAX_BYTES) return { entries: [], unknown: [say("texto demasiado longo")], cut: true };
    // Quoted/list syntax has precedence so every printable raw code can be
    // round-tripped, even when another code literally contains quote marks.
    const entire = raw.startsWith('"') || raw.startsWith("[") ? null : r.resolve(raw);
    if (entire) { put(entire, 1); return { entries: out, unknown, cut }; }
    if (raw === "-") return { entries: out, unknown, cut };
    if (raw.startsWith("[")) {
      try {
        const a = JSON.parse(raw);
        if (Array.isArray(a) && a.length <= MAX_CARDS * 2) {
          for (const item of a) typeof item === "string" ? put(item, 1) : record(item) && typeof item.code === "string" ? put(item.code, item.count) : unknown.push(say("entrada inválida"));
          return { entries: out, unknown, cut };
        }
      } catch (_) {}
      return { entries: [], unknown: [raw.slice(0, 100)], cut: false };
    }
    const chunks = []; let chunk = "", quoted = false, escape = false;
    for (const char of raw) {
      if (quoted) {
        chunk += char;
        if (escape) escape = false; else if (char === "\\") escape = true; else if (char === '"') quoted = false;
      } else if (char === '"') { quoted = true; chunk += char; }
      else if (char === ";" || char === "\n" || char === "\r") { chunks.push(chunk); chunk = ""; }
      else chunk += char;
    }
    chunks.push(chunk);
    if (quoted) return { entries: [], unknown: [say("aspas por fechar")], cut: false };
    for (let part of chunks) {
      part = part.trim(); if (!part) continue;
      if (part === col.title && chunks.length > 1) continue;
      const direct = part.startsWith('"') ? null : r.resolve(part);
      if (direct) { put(direct, 1); continue; }
      part = part.replace(HEADER, "").trim();
      if (!part || part === "-") continue;
      const afterHeader = part.startsWith('"') ? null : r.resolve(part);
      if (afterHeader) { put(afterHeader, 1); continue; }
      const parsed = naturalEntries(col, part);
      if (parsed.entries.length) parsed.entries.forEach(({ code, count }) => put(code, count));
      else unknown.push(parsed.ambiguous ? part + say(" — separação ambígua; separa os códigos com ponto e vírgula ou usa aspas") : part);
    }
    return { entries: out, unknown, cut };
  }
  function readCodes(col, text, keepRepeats) {
    const parsed = entries(col, text, 99), codes = [];
    for (const e of parsed.entries) for (let i = 0; i < (keepRepeats ? e.count : 1); i++) codes.push(e.code);
    return { codes, unknown: parsed.unknown, cut: parsed.cut };
  }
  function formatCounts(col, counts) {
    return col.codes.filter((code) => Number.isInteger(counts[code]) && counts[code] > 0).map((code) => JSON.stringify(code) + (counts[code] > 1 ? " ×" + counts[code] : "")).join("; ");
  }
  function writeCodes(col, codes) {
    const counts = Object.create(null), allowed = reader(col).exact;
    for (const code of codes) if (allowed.has(code)) counts[code] = (counts[code] || 0) + 1;
    return formatCounts(col, counts);
  }
  function readCopyBody(col, text) {
    const parsed = entries(col, text, 9999), target = Object.create(null), bad = parsed.unknown.slice();
    for (const { code, count } of parsed.entries) { target[code] = (target[code] || 0) + count; if (target[code] > 9999) bad.push(code + say(": quantidade superior a 9999")); }
    return { target, bad };
  }
  function readFriend(col, text, fallback) {
    const spares = new Set(), needs = new Set(), unknown = []; let mode = fallback;
    for (const raw of String(text || "").split(/\r?\n/)) {
      if (!raw.trim() || raw.trim() === col.title) continue;
      const header = HEADER.exec(raw.trim());
      if (header) mode = /^(falt|miss|need)/i.test(header[1]) ? "needs" : "spares";
      const body = raw.trim().replace(HEADER, "");
      if (header && /^(?:none|nenhum|nenhuma|-)$/i.test(body.trim())) continue;
      const parsed = readCodes(col, body);
      parsed.codes.forEach((code) => (mode === "needs" ? needs : spares).add(code));
      unknown.push(...parsed.unknown);
    }
    return { spares, needs, unknown };
  }
  function releaseLabel(definition) {
    const r = definition.release;
    return r.precision === "unknown" ? "Data desconhecida" : r.precision === "year" ? "Ano indicado: " + r.value : r.precision === "month" ? "Mês indicado: " + r.value : "Dia indicado: " + r.value;
  }

  return Object.freeze({ KEY, MAX_BYTES, MAX_CARDS, MAX_CATALOGUES, validate, parse, registry, list, find, identity, sameIdentity, collection, plan,
    resolveCode, readCodes, writeCodes, formatCounts, readCopyBody, readFriend, releaseLabel });
})();

// The same SET interface as numberSet/worldCupSet. The definition never holds
// quantities; existing movement, promise and photo keys retain their identity.
// Photographs of imported albums exist only in copies made with them (docs/COPIA-PRIVADA.md): { albums: { id: version }, covers: { entry: file } }.
const CATALOGUE_PICTURES = {/*IMAGENS*/};
// What the build knows about each album: its entry in the library (for the cover) and, when the publisher has one, its own list to open.
const ALBUM_FACTS = {/*ALBUNS*/};
const coverOf = (album) => { const file = CATALOGUE_PICTURES.covers?.[ALBUM_FACTS.entry?.[album]]; return file ? "assets/capas/" + file : ""; };
const officialListOf = (album) => ALBUM_FACTS.list?.[ALBUM_FACTS.entry?.[album]] || "";
function catalogueSet(c) {
  const cleanInput = (input) => {
    const raw = String(input || "");
    if (Catalogues.resolveCode(c, raw)) return raw;
    const marks = new Set([c.mark, c.mark.replace(/TROCA$/, "LISTA"), c.mark.replace(/TROCA$/, "COPIA")]);
    return raw.split(/\r?\n/).filter((line) => !marks.has(line.trim())).map((line) =>
      line.replace(/^(\s*(?:repetid[ao]s?|spares?|faltam|missing)(?:\s*\([^)]*\))?\s*:)\s*(?:none|nenhum[ao]?|-)\s*$/i, "$1 -")
    ).join("\n");
  };
  const sectionNamed = (text) => { const p = plain(text).trim(); return p ? c.sections.filter((s) => plain(s.name) === p).map((s) => s.id) : []; };
  const readCodes = (text, repeats) => {
    const read = Catalogues.readCodes(c, cleanInput(text), repeats), named = read.codes.length ? [] : sectionNamed(text);   // "Arsenal": a section, not a code
    return { ...read, unknown: named.length ? [] : read.unknown, sections: named };
  };
  const cards = Object.fromEntries(c.definition.cards.map((card) => [card.code, { name: card.name, club: card.club }]));
  const version = CATALOGUE_PICTURES.albums?.[c.id];
  return {
    ...(version ? { frontBundles: { collection: c.id, version, base: "assets/catalogos/" + c.id + "/" + version + "/", schema: "catalogue.front-bundle/1", partial: true } } : {}),
    sections: c.sections.map((s) => ({ ...s, ...(s.optional ? { note: "opcional" } : {}) })), cards,
    ...(c.sections.length > 12 ? { grouped: true } : {}),                 // many clubs: closed until tapped, like the teams of the World Cup
    readCodes,
    text: (counts) => Catalogues.formatCounts(c, counts),
    ranges: (codes) => Catalogues.writeCodes(c, codes),
    readCopyBody: (text) => Catalogues.readCopyBody(c, text),
    readFriend: (text, fallback) => Catalogues.readFriend(c, cleanInput(text), fallback),
    codeLike: { test: (text) => !!Catalogues.resolveCode(c, text) || /\d/.test(text) },
    exactCode: (text) => Catalogues.resolveCode(c, text),
    acceptsInput: (text) => { const r = readCodes(text, true); return r.codes.length > 0 && !r.unknown.length && !r.cut; },
    // A printed prefix alone does not establish an autograph trading rule.
    isAuto: () => false
  };
}
