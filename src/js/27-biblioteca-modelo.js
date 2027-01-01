// ---- Curated catalogue directory, separate from a collector's own albums ----
// Pure data preparation: no storage, network, inferred codes or automatic install.
// Catalogues.validate and Catalogues.plan remain the importer authorities.
const CatalogueLibraryModel = (() => {
  "use strict";
  const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u;
  const ID = /^lib_[a-z0-9][a-z0-9_-]{0,79}$/;
  const BUILT_INS = new Set(["idolos", "mundial26"]);
  const RESERVED = new Set(["__proto__", "prototype", "constructor"]);
  const MAX_ENTRIES = 200, MAX_NODES = 100000;
  const EVIDENCE = ["publisher", "two_lists", "list_and_total"];
  const FILE = /^catalogos\/(cat_[a-z0-9]{6,48})\.json$/, COUNTRIES = ["GB", "PT"], FORMATS = ["stickers", "cards"];
  const folded = (value) => String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/gu, " ").trim();
  // The same album under two identifiers. Stickers and cards are different albums even when the name is the same.
  const sameAlbum = (entry) => [entry.publisher, entry.season, entry.format, entry.edition, entry.market, entry.title].map(folded).join("|");
  const targetOf = (entry) => entry.builtInId || entry.definition?.id || entry.reference?.id || null;
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const plainRecord = (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === null || Object.getPrototypeOf(prototype) === null;
  };
  function freeze(value) {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      Object.values(value).forEach(freeze); Object.freeze(value);
    }
    return value;
  }
  function safeTree(input) {
    const visiting = new Set(); let nodes = 0;
    function walk(value, depth) {
      if (++nodes > MAX_NODES || depth > 16) return false;
      if (value === null || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) return true;
      if (typeof value === "string") return value.length <= 2 * 1024 * 1024;
      if ((!Array.isArray(value) && !plainRecord(value)) || visiting.has(value)) return false;
      if (Array.isArray(value) && value.length > MAX_NODES) return false;
      visiting.add(value);
      for (const key of Object.keys(value)) {
        if (RESERVED.has(key) || (Array.isArray(value) && !/^(?:0|[1-9]\d*)$/.test(key))) return false;
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!descriptor || !own(descriptor, "value") || !walk(descriptor.value, depth + 1)) return false;
      }
      visiting.delete(value); return true;
    }
    return walk(input, 0);
  }
  function validDay(value) {
    const m = typeof value === "string" && /^(?!0000)(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!m) return false;
    const y = +m[1], month = +m[2], day = +m[3], leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    return month >= 1 && month <= 12 && day >= 1 && day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  }
  // Syntactic public HTTPS validation; no DNS lookup or publisher endorsement.
  function safeSourceURL(value) {
    if (typeof value !== "string" || !value || value.length > 2048 || value.trim() !== value || CONTROL.test(value)) return "";
    try {
      const url = new URL(value), host = url.hostname.toLowerCase().replace(/\.$/, "");
      if (url.protocol !== "https:" || url.username || url.password || url.hash || (url.port && url.port !== "443")) return "";
      if (/^https:\/\/[^/?#]*@/i.test(value) || !host.includes(".") || host.includes(":") || /^[\d.]+$/.test(host)) return "";
      if (/(?:^|\.)(?:localhost|local|localdomain|internal|intranet|lan|home|corp|test|invalid|onion|arpa)$/.test(host)) return "";
      if (!host.split(".").every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))) return "";
      if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(host.split(".").pop())) return "";
      url.hostname = host; return url.href;
    } catch (_) { return ""; }
  }
  function build(input, options = {}) {
    const errors = [], warnings = [], entries = [];
    const issue = (message) => { if (errors.length < 40) errors.push(message); };
    let updatedOn = null;
    const result = () => freeze({ ok: !errors.length, updatedOn, entries: errors.length ? [] : entries, errors, warnings });
    if (!safeTree(input) || !plainRecord(input)) { issue("The directory must contain bounded plain JSON data, without accessors or reserved keys."); return result(); }
    if (!plainRecord(options)) { issue("Directory options must be a plain object."); return result(); }
    function keys(value, allowed, label) {
      if (!plainRecord(value)) { issue(label + " must be an object."); return false; }
      for (const key of Object.keys(value)) if (!allowed.includes(key)) issue(label + ": unsupported field " + key + ".");
      return true;
    }
    function text(value, label, max, nullable = false) {
      if (nullable && value == null) return null;
      if (typeof value !== "string" || !value.trim() || value.length > max || CONTROL.test(value) || /<[^>]*>/u.test(value)) {
        issue(label + " must be readable plain text."); return nullable ? null : "";
      }
      return value.trim().normalize("NFC");
    }
    function link(value, label) {
      if (value == null) return null;
      const url = safeSourceURL(value); if (!url) issue(label + " must be a public HTTPS URL without credentials or fragments.");
      return url || null;
    }
    function total(value, label) {
      if (value == null) return null;
      if (!Number.isSafeInteger(value) || value < 0 || value > 1000000) { issue(label + " must be a nonnegative integer or null."); return null; }
      return value;
    }
    keys(input, ["schemaVersion", "updatedOn", "entries"], "Directory");
    if (input.schemaVersion !== 1) issue("Unsupported directory schema version.");
    if (!validDay(input.updatedOn)) issue("updatedOn must be a valid YYYY-MM-DD day."); else updatedOn = input.updatedOn;
    if (!Array.isArray(input.entries) || input.entries.length > MAX_ENTRIES) { issue("The directory must contain at most " + MAX_ENTRIES + " entries."); return result(); }
    const builtinList = options.builtIns === undefined ? [] : options.builtIns;
    const installed = options.installedCatalogues === undefined ? [] : options.installedCatalogues;
    const previous = options.previousEntries === undefined ? [] : options.previousEntries;
    if (!Array.isArray(builtinList) || !Array.isArray(installed) || !Array.isArray(previous) || !safeTree(previous)) {
      issue("Built-ins, installed catalogues and previous directory entries must be explicit arrays."); return result();
    }
    if (!previous.every((entry) => plainRecord(entry) && typeof entry.id === "string" && ID.test(entry.id)) ||
        new Set(previous.map((entry) => entry.id)).size !== previous.length) {
      issue("Previous directory entries must have unique stable identifiers."); return result();
    }
    const builtins = new Map(builtinList.filter((item) => item && BUILT_INS.has(item.id)).map((item) => [item.id, item]));
    const priorById = new Map(previous.map((entry) => [entry.id, entry]));
    const ids = new Set(), targets = new Set(), albums = new Set(), catalogues = options.catalogues;
    for (const raw of input.entries) {
      const startErrors = errors.length;
      if (!keys(raw, ["id", "title", "publisher", "season", "edition", "market", "release", "source", "checklist", "images", "builtInId", "catalogue", "note", "note_en", "format", "countries"], "Entry")) continue;
      const id = typeof raw.id === "string" && ID.test(raw.id) ? raw.id : "";
      if (!id || ids.has(id)) issue("Each entry needs a unique stable lib_ identifier.");
      ids.add(id);
      const label = id || "Entry";
      const entry = { id, title: text(raw.title, label + " title", 180), publisher: text(raw.publisher, label + " publisher", 100),
        season: text(raw.season, label + " season", 60), edition: text(raw.edition, label + " edition", 100, true),
        market: text(raw.market, label + " market", 100, true),
        release: { status: "unknown", precision: "unknown", value: null },
        source: { label: "", url: null, checkedOn: null },
        checklist: { status: "unknown", baseTotal: null, optionalTotal: null, sourceURL: null, evidence: null, waiting: [] },
        images: { status: "unknown", sourceURL: null }, builtInId: raw.builtInId ?? null,
        revision: null, definition: null, reference: null, format: raw.format ?? null, countries: raw.countries === undefined ? [] : raw.countries, note: raw.note == null ? "" : text(raw.note, label + " note", 1200),
        note_en: raw.note_en == null ? "" : text(raw.note_en, label + " English note", 1200),
        action: { kind: "unavailable", reason: "checklist_pending", collectionId: null, importAction: null } };
      if (keys(raw.release, ["status", "precision", "value"], label + " release")) {
        const r = raw.release;
        if (!["unknown", "announced", "released"].includes(r.status)) issue(label + ": unknown release status.");
        if (!["unknown", "year", "month", "day"].includes(r.precision)) issue(label + ": unknown release-date precision.");
        const correct = r.precision === "unknown" ? r.value === null : r.precision === "year" ? typeof r.value === "string" && /^(?!0000)\d{4}$/.test(r.value) :
          r.precision === "month" ? typeof r.value === "string" && /^(?!0000)\d{4}-(?:0[1-9]|1[0-2])$/.test(r.value) : r.precision === "day" && validDay(r.value);
        if (!correct) issue(label + ": release date does not match its stated precision.");
        entry.release = { status: r.status, precision: r.precision, value: r.value };
      }
      if (keys(raw.source, ["label", "url", "checkedOn"], label + " source")) {
        entry.source = { label: text(raw.source.label, label + " source label", 240), url: link(raw.source.url, label + " source URL"), checkedOn: raw.source.checkedOn ?? null };
        if (entry.source.checkedOn !== null && (!validDay(entry.source.checkedOn) || entry.source.checkedOn > input.updatedOn)) issue(label + ": source check must be a valid day no later than updatedOn.");
      }
      if (entry.release.status !== "unknown" && (!entry.source.url || !entry.source.checkedOn)) issue(label + ": a release claim needs a dated public source.");
      if (keys(raw.checklist, ["status", "baseTotal", "optionalTotal", "sourceURL", "evidence", "waiting"], label + " checklist")) {
        if (!["unknown", "pending", "ready"].includes(raw.checklist.status)) issue(label + ": unknown checklist status.");
        entry.checklist = { status: raw.checklist.status, baseTotal: total(raw.checklist.baseTotal, label + " base total"),
          optionalTotal: total(raw.checklist.optionalTotal, label + " optional total"), sourceURL: link(raw.checklist.sourceURL, label + " checklist URL"),
          evidence: raw.checklist.evidence ?? null, waiting: [] };
        // What confirms the main collection, and which extras still wait beside it without holding it.
        const { evidence, waiting = [] } = raw.checklist;
        if (evidence != null && (!EVIDENCE.includes(evidence) || raw.checklist.status !== "ready")) issue(label + ": unknown or early proof of the list.");
        if (!Array.isArray(waiting) || waiting.length > 12 || (waiting.length && raw.checklist.status !== "ready")) issue(label + ": the extras that wait must be a short list beside a ready main collection.");
        else for (const part of waiting) {
          if (!keys(part, ["name", "name_en", "total"], label + " waiting part")) continue;
          if (part.total != null && (!Number.isSafeInteger(part.total) || part.total < 1)) issue(label + ": a part that waits needs a number of cards or null.");
          entry.checklist.waiting.push({ name: text(part.name, label + " part name", 80), name_en: text(part.name_en, label + " English part name", 80), total: part.total ?? null });
        }
      }
      if (keys(raw.images, ["status", "sourceURL"], label + " images")) {
        if (!["unknown", "not_ready", "partial", "ready"].includes(raw.images.status)) issue(label + ": unknown image status.");
        entry.images = { status: raw.images.status, sourceURL: link(raw.images.sourceURL, label + " image source URL") };
        if (["partial", "ready"].includes(entry.images.status) && !entry.images.sourceURL) issue(label + ": available images need a source URL.");
      }
      if (entry.builtInId !== null && (!BUILT_INS.has(entry.builtInId) || !builtins.has(entry.builtInId))) issue(label + ": the built-in collection is not recognised by this app.");
      if (entry.builtInId !== null && raw.catalogue != null) issue(label + ": an entry cannot replace a built-in with an imported catalogue.");
      if (entry.builtInId !== null && builtins.has(entry.builtInId)) {
        if (entry.title !== builtins.get(entry.builtInId).title) issue(label + ": the built-in title does not match the app collection.");
        entry.action = { kind: "open_builtin", reason: "builtin_existing", collectionId: entry.builtInId, importAction: null };
      }
      if (entry.format !== null && !FORMATS.includes(entry.format)) issue(label + ": unknown kind of collection.");
      if (raw.countries !== undefined && (!Array.isArray(raw.countries) || !raw.countries.length || new Set(raw.countries).size !== raw.countries.length || !raw.countries.every((c) => COUNTRIES.includes(c)))) {
        issue(label + ": countries must be GB, PT or both."); entry.countries = [];
      } else entry.countries = [...entry.countries];
      if (plainRecord(raw.catalogue) && own(raw.catalogue, "file")) {
        const ref = raw.catalogue;
        keys(ref, ["file", "id", "revision"], label + " list file");
        if (typeof ref.file !== "string" || FILE.exec(ref.file)?.[1] !== ref.id || !Number.isSafeInteger(ref.revision) || ref.revision < 1) issue(label + ": the list file needs its own address, identifier and revision.");
        else if (!catalogues || typeof catalogues.find !== "function") issue(label + ": the existing catalogue validator/import planner is required.");
        else { entry.reference = { file: ref.file, id: ref.id, revision: ref.revision }; entry.revision = ref.revision; }
      } else if (raw.catalogue != null) {
        if (!catalogues || typeof catalogues.validate !== "function" || typeof catalogues.plan !== "function") issue(label + ": the existing catalogue validator/import planner is required.");
        else {
          let checked;
          try { checked = catalogues.validate(raw.catalogue); } catch (_) { checked = null; }
          if (!checked?.ok) issue(label + ": catalogue definition failed the existing importer validation.");
          else {
            entry.definition = checked.value; entry.revision = checked.value.revision;
            for (const key of ["title", "publisher", "season", "edition", "market"]) {
              if (entry[key] !== checked.value[key]) issue(label + ": directory and catalogue disagree on " + key + ".");
            }
            // Release news is editorial directory metadata. Correcting its date
            // or status must not change the catalogue revision used by swaps.
            const kinds = new Map(checked.value.sections.map((s) => [s.id, s.kind]));
            const baseTotal = checked.value.cards.filter((card) => kinds.get(card.section) === "base").length;
            const optionalTotal = checked.value.cards.length - baseTotal;
            for (const [key, count] of Object.entries({ baseTotal, optionalTotal })) {
              if (entry.checklist[key] !== null && entry.checklist[key] !== count) issue(label + ": declared " + key + " disagrees with exact catalogue membership.");
              entry.checklist[key] = count;
            }
            if (entry.images.status === "ready" && checked.value.cards.some((card) => card.image.status !== "provided")) issue(label + ": images cannot be ready while catalogue images are missing.");
          }
        }
      }
      if (entry.checklist.status === "ready" && entry.builtInId === null) {
        if (entry.reference) {
          if (entry.checklist.baseTotal === null || entry.checklist.optionalTotal === null || !entry.checklist.sourceURL || !entry.source.checkedOn || !entry.edition || !entry.market) issue(label + ": a ready list needs its edition, market, totals and dated source.");
        } else if (!entry.definition || !entry.checklist.sourceURL || !entry.source.checkedOn || !entry.definition.source.url ||
            safeSourceURL(entry.definition.source.url) !== entry.checklist.sourceURL) issue(label + ": a ready checklist needs a complete validated definition and its dated source.");
      }
      const target = targetOf(entry), album = sameAlbum(entry);
      if (albums.has(album)) issue(label + ": this album already appears in the directory under another identifier."); albums.add(album);
      if (target) { if (targets.has(target)) issue(label + ": this collection target already appears in the directory."); targets.add(target); }
      const prior = priorById.get(entry.id);
      if (prior) {
        for (const key of ["publisher", "season", "edition", "market"]) {
          // Unknown edition/market may be refined; a known identity is never reassigned.
          if (prior[key] != null && prior[key] !== entry[key]) issue(label + ": a stable directory ID cannot change its " + key + ".");
        }
        const priorTarget = targetOf(prior);
        if (priorTarget && priorTarget !== target) issue(label + ": a stable directory ID cannot change its collection target.");
        if (prior.definition && entry.definition && catalogues?.plan) {
          try { if (!catalogues.plan(entry.definition, [prior.definition], []).ok) issue(label + ": catalogue revision conflicts with the previous directory definition."); }
          catch (_) { issue(label + ": the previous catalogue revision cannot be reconciled safely."); }
        }
      }
      if (errors.length !== startErrors) continue;
      if (entry.definition && entry.checklist.status === "ready") {
        let plan;
        try { plan = catalogues.plan(entry.definition, installed, builtinList.map((item) => item.id)); } catch (_) { plan = null; }
        if (!plan?.ok) {
          entry.action = { kind: "unavailable", reason: "import_conflict", collectionId: entry.definition.id, importAction: null };
          warnings.push(label + ": the existing importer requires this conflict to be resolved before adding or updating.");
        } else {
          const duplicate = plan.action === "duplicate";
          entry.action = { kind: duplicate ? "already_added" : "review_import", reason: duplicate ? "already_added" : "ready_for_review", collectionId: entry.definition.id, importAction: plan.action };
        }
      }
      if (entry.reference && entry.checklist.status === "ready") {
        const { id: list, revision } = entry.reference, old = catalogues.find(list, installed);
        const conflict = builtinList.some((item) => item.id === list) || (old ? !catalogues.sameIdentity(old, entry) :
          installed.some((other) => catalogues.sameIdentity(other, entry) && folded(other.title) === folded(entry.title)));
        entry.action = conflict ? { kind: "unavailable", reason: "import_conflict", collectionId: list, importAction: null } :
          old && old.revision >= revision ? { kind: "already_added", reason: "already_added", collectionId: list, importAction: "duplicate" } :
          { kind: "review_import", reason: "ready_for_review", collectionId: list, importAction: old ? "update" : "add" };
      }
      entries.push(entry);
    }
    return result();
  }
  // Pages of the directory joined to the library in the page: the first record of an identifier, an album or a list stays.
  function merge(lists) {
    const seen = new Set(), result = [];
    for (const entry of lists.flat()) {
      const keys = ["id " + entry.id, "album " + sameAlbum(entry), ...(targetOf(entry) ? ["list " + targetOf(entry)] : [])];
      if (keys.some((key) => seen.has(key))) continue;
      keys.forEach((key) => seen.add(key)); result.push(entry);
    }
    return Object.freeze(result);
  }
  // A list read from its own file must be exactly the one the entry announced.
  function matches(entry, input, catalogues) {
    const errors = []; let checked = null;
    try { checked = catalogues.validate(input); } catch (_) {}
    const d = checked?.ok ? checked.value : null;
    if (!entry?.reference || !d) errors.push("The list could not be validated.");
    else {
      const base = new Set(d.sections.filter((s) => s.kind === "base").map((s) => s.id)), baseTotal = d.cards.filter((card) => base.has(card.section)).length;
      if (d.id !== entry.reference.id || d.revision !== entry.reference.revision) errors.push("Another list or revision.");
      for (const key of ["title", "publisher", "season", "edition", "market"]) if (d[key] !== entry[key]) errors.push("The list disagrees on " + key + ".");
      if (baseTotal !== entry.checklist.baseTotal || d.cards.length - baseTotal !== entry.checklist.optionalTotal) errors.push("The list has another number of codes.");
      if (safeSourceURL(d.source.url) !== entry.checklist.sourceURL) errors.push("The list has another source.");
    }
    return freeze({ ok: !errors.length, definition: errors.length ? null : d, errors });
  }
  // Announced or released says nothing about the list, and photographs never stand in for it.
  function readiness(entry) {
    if (entry.builtInId === null && entry.checklist.status !== "ready") return "discovered";
    return entry.images.status === "ready" ? "visual" : "ready";
  }
  // The year a collection is kept under: the later year of its season, so 2026/27 sits with 2027. No year in the season, no year.
  function yearOf(entry) {
    const found = /(?:^|\D)((?:19|20)\d\d)(?:\s*[\/\-–]\s*(\d\d(?:\d\d)?))?(?!\d)/.exec(String(entry?.season ?? ""));
    if (!found) return null;
    const first = Number(found[1]);
    if (!found[2]) return first;
    const second = found[2].length === 4 ? Number(found[2]) : Math.floor(first / 100) * 100 + Number(found[2]);
    if (second === first + 1) return second;
    return found[2].length === 2 && second + 100 === first + 1 ? second + 100 : first;       // 1999/00 is 2000; only two figures are completed with the century
  }
  const newestFirst = (a, b) => a === null ? (b === null ? 0 : 1) : b === null ? -1 : b - a;
  // The years that have a collection, newest first; the collections without a year come last.
  function years(entries) { return Object.freeze([...new Set(entries.map(yearOf))].sort(newestFirst)); }
  // The same collections under their years, newest first, keeping the given order inside each year.
  function byYear(entries) { return Object.freeze(entries.map((entry, at) => [yearOf(entry), at, entry]).sort((a, b) => newestFirst(a[0], b[0]) || a[1] - b[1]).map((row) => row[2])); }
  function filter(entries, options = {}) {
    if (!Array.isArray(entries) || !plainRecord(options)) throw new TypeError("Directory filtering requires an entries array and options.");
    const status = options.status ?? "all", country = options.country ?? "all", year = options.year ?? "all";
    if (!["all", "available", "announced", "released", "checklist_pending", "images_ready", "country_pt", "country_gb"].includes(status)) throw new TypeError("Unknown catalogue-directory filter.");
    if (!["all", "PT", "GB"].includes(country)) throw new TypeError("Unknown catalogue-directory country.");
    if (year !== "all" && year !== "none" && !Number.isInteger(year)) throw new TypeError("Unknown catalogue-directory year.");       // every year yearOf can read can be asked for
    const terms = folded(options.query || "").split(" ").filter(Boolean);
    return Object.freeze(entries.filter((entry) => {
      if (country !== "all" && !entry.countries.includes(country)) return false;
      if (year !== "all" && yearOf(entry) !== (year === "none" ? null : year)) return false;
      if (status === "available" && entry.action.kind === "unavailable") return false;
      if (["announced", "released"].includes(status) && entry.release.status !== status) return false;
      if (status === "checklist_pending" && (entry.builtInId !== null || entry.checklist.status === "ready")) return false;
      if (status === "images_ready" && entry.images.status !== "ready") return false;
      if (status.startsWith("country_") && !entry.countries.includes(status.slice(8).toUpperCase())) return false;
      if (!terms.length) return true;                 // nothing typed: no text to fold
      const haystack = folded([entry.title, entry.publisher, entry.season, entry.edition, entry.market, entry.note, entry.note_en].join(" "));
      return terms.every((term) => haystack.includes(term));
    }));
  }
  function labels(entry, language = "pt") {
    const en = language === "en", tx = (pt, english) => en ? english : pt;
    const release = { unknown: tx("Lançamento por confirmar", "Release unconfirmed"), announced: tx("Anunciada", "Announced"), released: tx("Lançada", "Released") }[entry.release.status];
    const waits = entry.checklist.waiting || [];
    const checklist = { unknown: tx("Lista por confirmar", "Checklist unconfirmed"), pending: tx("Lista em preparação", "Checklist pending"),
      ready: waits.length ? tx("Coleção principal pronta; extras por confirmar", "Main collection ready; extras unconfirmed") : tx("Lista pronta", "Checklist ready") }[entry.checklist.status];
    const evidence = { publisher: tx("Lista da própria editora", "The publisher's own list"), two_lists: tx("Duas listas independentes com os mesmos códigos", "Two independent lists with the same codes"),
      list_and_total: tx("Uma lista completa com o número de códigos indicado pela editora", "One complete list with the number of codes stated by the publisher") }[entry.checklist.evidence] || "";
    const waiting = waits.map((part) => (en ? part.name_en : part.name) + (part.total ? " (" + part.total + ")" : "")).join(", ");
    const images = { unknown: tx("Imagens por confirmar", "Images unconfirmed"), not_ready: tx("Imagens ainda não disponíveis", "Images not ready"), partial: tx("Algumas imagens disponíveis", "Some images available"), ready: tx("Imagens prontas", "Images ready") }[entry.images.status];
    let date = tx("Data por confirmar", "Date unconfirmed");
    if (entry.release.precision === "year") date = tx("Ano indicado: ", "Year stated: ") + entry.release.value;
    else if (entry.release.precision === "month") date = tx("Mês indicado: ", "Month stated: ") + entry.release.value;
    else if (entry.release.precision === "day") {
      const parts = entry.release.value.split("-").map(Number), day = new Date(0);
      day.setUTCHours(12, 0, 0, 0); day.setUTCFullYear(parts[0], parts[1] - 1, parts[2]);
      date = new Intl.DateTimeFormat(en ? "en-GB" : "pt-PT", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(day);
    }
    const action = { open_builtin: tx("Abrir álbum", "Open album"), already_added: tx("Já adicionado", "Already added"),
      review_import: entry.action.importAction === "update" ? tx("Rever atualização", "Review update") : tx("Rever e adicionar", "Review and add"),
      unavailable: tx("Ainda não disponível", "Not available yet") }[entry.action.kind];
    const reason = { builtin_existing: tx("Catálogo já incluído na aplicação.", "Catalogue already included in the app."),
      checklist_pending: tx("A lista da coleção principal ainda precisa de validação.", "The main collection's list still needs validation."),
      import_conflict: tx("Esta edição precisa de revisão antes de ser adicionada ou atualizada.", "This edition needs review before it can be added or updated."),
      already_added: tx("Esta edição e revisão já estão nas tuas coleções.", "This edition and revision are already in your collections."),
      ready_for_review: tx("Só será adicionada ou atualizada depois de reveres e confirmares.", "It will only be added or updated after you review and confirm.") }[entry.action.reason];
    const ready = { discovered: tx("Descoberta", "Discovered"), ready: tx("Pronta para colecionar", "Ready to collect"), visual: tx("Álbum visual completo", "Full visual album") }[readiness(entry)];
    return freeze({ readiness: ready, release, checklist, images, date, edition: entry.edition || tx("Edição por confirmar", "Edition unconfirmed"),
      market: entry.market || tx("Mercado por confirmar", "Market unconfirmed"), action, reason, evidence, waiting, note: en ? entry.note_en || entry.note : entry.note });
  }
  return Object.freeze({ build, byYear, filter, labels, matches, merge, readiness, safeSourceURL, yearOf, years });
})();
if (typeof module !== "undefined" && module.exports) module.exports = CatalogueLibraryModel;
