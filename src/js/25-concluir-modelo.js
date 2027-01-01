// ---- Read-only completion plan from an existing collection snapshot ----
// Exact printed codes and section order come from the collection. No storage,
// network requests, inferred names, optional categories or inventory changes.
const FinishPlanModel = (() => {
  "use strict";
  const CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
  const plainRecord = (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  };
  const validText = (value) => typeof value === "string" && value.length > 0 && value.trim() === value && !CONTROL.test(value);
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  function quantity(map, code, label) {
    if (!own(map, code)) return 0;
    const descriptor = Object.getOwnPropertyDescriptor(map, code);
    const value = descriptor && own(descriptor, "value") ? descriptor.value : undefined;
    if (!Number.isInteger(value) || value < 0 || value > 9999) {
      throw new TypeError(label + " must contain integers from 0 to 9999 for known codes.");
    }
    return value;
  }
  const frozen = (items) => Object.freeze(items);

  function build(input, options = {}) {
    if (!plainRecord(input) || !Array.isArray(input.sections)) throw new TypeError("A collection with a sections array is required.");
    if (!plainRecord(options) || (own(options, "includeOptional") && typeof options.includeOptional !== "boolean")) {
      throw new TypeError("includeOptional must be a boolean when supplied.");
    }
    const includeOptional = options.includeOptional !== false;
    const quantities = input.quantities === undefined ? {} : input.quantities;
    const promised = input.promised === undefined ? {} : input.promised;
    if (!plainRecord(quantities) || !plainRecord(promised)) throw new TypeError("Quantities and promises must be plain code-to-integer maps.");

    const sectionIds = new Set(), allCodes = new Set(), counts = new Map();
    // Validate the entire snapshot, including explicitly excluded optional sections.
    // Unknown map keys are deliberately ignored; they cannot become album codes.
    for (const section of input.sections) {
      if (!plainRecord(section) || !validText(section.id) || !validText(section.name) || !Array.isArray(section.codes) ||
          (own(section, "optional") && typeof section.optional !== "boolean")) {
        throw new TypeError("Every section needs an exact id, name and codes array, with an optional boolean flag.");
      }
      if (sectionIds.has(section.id)) throw new TypeError("Section ids must be unique.");
      sectionIds.add(section.id);
      for (const code of section.codes) {
        if (!validText(code)) throw new TypeError("Every printed code must be a nonempty exact string.");
        if (allCodes.has(code)) throw new TypeError("Printed codes must be unique across all sections.");
        allCodes.add(code);
        counts.set(code, { held: quantity(quantities, code, "Quantities"), promised: quantity(promised, code, "Promises") });
      }
    }

    let total = 0, ownedUnique = 0, optionalTotal = 0, availableCopies = 0, promisedCopies = 0;
    const missingCodes = [], available = [], sections = [];
    for (const source of input.sections) {
      if (!includeOptional && source.optional === true) continue;
      const missing = [];
      let owned = 0;
      for (const code of source.codes) {
        const count = counts.get(code), duplicates = Math.max(0, count.held - 1);
        const reserved = Math.min(duplicates, count.promised), free = duplicates - reserved;
        if (count.held > 0) owned++; else { missing.push(code); missingCodes.push(code); }
        if (free > 0) available.push(frozen({ code, quantity: free }));
        availableCopies += free;
        promisedCopies += reserved;
      }
      const sectionTotal = source.codes.length;
      total += sectionTotal; ownedUnique += owned;
      if (source.optional === true) optionalTotal += sectionTotal;
      sections.push(frozen({ id: source.id, name: source.name, total: sectionTotal, ownedUnique: owned,
        missingCodes: frozen(missing), complete: sectionTotal > 0 && missing.length === 0 }));
    }
    const nearest = sections.map((section, index) => ({ section, index }))
      .filter(({ section }) => section.missingCodes.length > 0)
      .sort((a, b) => a.section.missingCodes.length - b.section.missingCodes.length || a.index - b.index)
      .map(({ section }) => section);
    const complete = total > 0 && missingCodes.length === 0;
    return frozen({ includeOptional, total, ownedUnique, missingCodes: frozen(missingCodes),
      available: frozen(available), availableCopies, promisedCopies,
      percent: total === 0 ? 0 : complete ? 100 : Math.floor(ownedUnique * 100 / total),
      complete, optionalTotal, sections: frozen(sections), nearest: frozen(nearest) });
  }
  // Use the existing swap-list grammar: counts belong inside the header, never
  // after a bare "Missing:" label where the list parser would read them as codes.
  // The caller supplies this collection's exact title, LIST_MARK and formatter.
  function missingList(plan, options) {
    if (!plainRecord(plan) || !Number.isSafeInteger(plan.total) || plan.total < 0 ||
        !Number.isSafeInteger(plan.ownedUnique) || plan.ownedUnique < 0 || plan.ownedUnique > plan.total ||
        !Array.isArray(plan.missingCodes) || plan.missingCodes.length !== plan.total - plan.ownedUnique ||
        !plan.missingCodes.every(validText) || new Set(plan.missingCodes).size !== plan.missingCodes.length) {
      throw new TypeError("A consistent completion plan with exact missing codes is required.");
    }
    if (!plainRecord(options) || !validText(options.title) ||
        typeof options.marker !== "string" || !/^[A-Z0-9]+-LISTA$/.test(options.marker) ||
        !["pt", "en"].includes(options.language) || typeof options.formatCodes !== "function") {
      throw new TypeError("An exact title, LISTA marker, pt/en language and collection formatter are required.");
    }
    const formatted = options.formatCodes(frozen(plan.missingCodes.slice()));
    if (typeof formatted !== "string" || CONTROL.test(formatted) ||
        (formatted && formatted.trim() !== formatted) || (!formatted && plan.missingCodes.length)) {
      throw new TypeError("The collection formatter must return one line containing all missing codes.");
    }
    const pt = options.language === "pt";
    const scope = plan.includeOptional === false ? (pt ? "só base, " : "base only, ") : "";
    return options.title + "\n" + (pt ? "Faltam (" : "Missing (") + scope + plan.missingCodes.length +
      (pt ? " de " : " of ") + plan.total + "): " + (formatted || (pt ? "nenhuma" : "none")) +
      "\n" + options.marker;
  }
  return Object.freeze({ build, missingList });
})();
if (typeof module !== "undefined" && module.exports) module.exports = FinishPlanModel;
