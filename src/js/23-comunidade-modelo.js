// ---- Pure community presentation model: no network or storage writes ----
const CommunityModel = (() => {
  "use strict";
  const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u;
  const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
  const MAX_SEQUENCE = 2147483647;
  const encoder = new TextEncoder();
  const monthFormats = Object.freeze({
    pt: new Intl.DateTimeFormat("pt-PT", { month: "short", timeZone: "UTC" }),
    en: new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" })
  });
  const languageOf = (language) => language === "en" ? "en" : "pt";
  const plainRecord = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  const string = (x, max) => typeof x === "string" && x.trim() && x.length <= max && !CONTROL.test(x)
    ? x.trim().normalize("NFC") : "";

  // Syntactic public-host validation only, not a DNS or publisher-verification claim.
  // IP literals are deliberately excluded, including public IP addresses.
  function safeSourceURL(value) {
    if (typeof value !== "string" || !value || value.length > 2048 || value.trim() !== value || CONTROL.test(value)) return "";
    try {
      const u = new URL(value), host = u.hostname.toLowerCase().replace(/\.$/, "");
      if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return "";
      if (!host.includes(".") || host.includes(":") || /[\[\]]/.test(host) || /^[\d.]+$/.test(host)) return "";
      if (/(?:^|\.)(?:localhost|local|localdomain|internal|intranet|lan|home|corp|test|invalid|example|onion|arpa)$/.test(host)) return "";
      if (/(?:^|\.)example\.(?:com|net|org)$/.test(host)) return "";
      if (!host.split(".").every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))) return "";
      if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(host.split(".").pop())) return "";
      // Reject even empty userinfo syntax rather than normalising it away.
      if (/^https:\/\/[^/?#]*@/i.test(value)) return "";
      u.hostname = host;
      return u.href;
    } catch (_) { return ""; }
  }

  function day(value) {
    if (typeof value !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, date] = value.split("-").map(Number);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (month < 1 || month > 12 || date < 1 || date > days[month - 1]) return null;
    const out = new Date(0);
    out.setUTCHours(12, 0, 0, 0);
    out.setUTCFullYear(year, month - 1, date);
    return out;
  }

  function normaliseEvent(input) {
    if (!plainRecord(input) || input.verificationStatus !== "organiser_verified" || input.calendarEligible !== true || input.status !== "scheduled_by_organiser") return null;
    if (!["GB", "PT"].includes(input.countryCode) || !["day", "range"].includes(input.datePrecision)) return null;
    if (input.startTime != null || input.endTime != null) return null; // Never silently discard verified hours.
    const id = typeof input.id === "string" && IDENTIFIER.test(input.id) ? input.id : "";
    const title = string(input.title, 180), venue = string(input.venue, 240), city = string(input.city, 120), organiser = string(input.organiser, 200);
    const sourceURL = safeSourceURL(input.sourceURL), start = day(input.startDate), end = day(input.endDateInclusive), captured = day(input.capturedOn);
    const calendarSequence = input.calendarSequence === undefined ? 0 : input.calendarSequence;
    if (!id || !title || !venue || !city || !organiser || !sourceURL || !start || !end || !captured) return null;
    if (end < start || input.endDateInclusive === "9999-12-31" || (input.datePrecision === "day" && input.startDate !== input.endDateInclusive)) return null;
    if (!Number.isSafeInteger(calendarSequence) || calendarSequence < 0 || calendarSequence > MAX_SEQUENCE) return null;
    return Object.freeze({ id, title, venue, city, organiser, sourceURL, countryCode: input.countryCode,
      datePrecision: input.datePrecision, startDate: input.startDate, endDateInclusive: input.endDateInclusive,
      startTime: null, endTime: null, capturedOn: input.capturedOn, calendarSequence,
      status: "scheduled_by_organiser", verificationStatus: "organiser_verified", calendarEligible: true });
  }

  function validEvents(rawEvents) {
    if (!Array.isArray(rawEvents)) return [];
    const accepted = new Map(), conflicts = new Set();
    for (const raw of rawEvents) {
      const event = normaliseEvent(raw);
      if (!event || conflicts.has(event.id)) continue;
      const previous = accepted.get(event.id);
      if (previous && JSON.stringify(previous) !== JSON.stringify(event)) {
        accepted.delete(event.id); conflicts.add(event.id);
      } else if (!previous) accepted.set(event.id, event);
    }
    return [...accepted.values()];
  }

  const foldText = (value) => String(value).normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-PT").replace(/\s+/gu, " ").trim();
  function filterEvents(events, options = {}) {
    const country = options.country === undefined ? "all" : options.country;
    if (!["all", "GB", "PT"].includes(country)) throw new TypeError("Unknown community country filter.");
    const hasToday = options.today !== undefined && options.today !== null && options.today !== "";
    if (hasToday && !day(options.today)) throw new TypeError("The community date filter must use a valid YYYY-MM-DD day.");
    const query = typeof options.query === "string" ? foldText(options.query).split(" ").filter(Boolean) : [];
    const saved = new Set(Array.isArray(options.savedIds) ? options.savedIds.filter((id) => typeof id === "string") : []);
    return validEvents(events).filter((event) => {
      if (country !== "all" && event.countryCode !== country) return false;
      if (options.savedOnly === true && !saved.has(event.id)) return false;
      if (hasToday && options.includePast !== true && event.endDateInclusive < options.today) return false;
      const haystack = foldText([event.title, event.city, event.venue, event.organiser, event.countryCode,
        event.countryCode === "PT" ? "Portugal" : "Reino Unido United Kingdom UK"].join(" "));
      return query.every((term) => haystack.includes(term));
    }).sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id));
  }

  function requireEvent(event) {
    const clean = normaliseEvent(event);
    if (!clean) throw new TypeError("A verified date-only event is required.");
    return clean;
  }
  function dateLabel(event, language = "pt") {
    const e = requireEvent(event), start = day(e.startDate), end = day(e.endDateInclusive);
    const first = start.getUTCDate(), last = end.getUTCDate(), year = start.getUTCFullYear(), lastYear = end.getUTCFullYear();
    const monthFormat = monthFormats[languageOf(language)];
    const month = monthFormat.format(start), lastMonth = monthFormat.format(end);
    if (e.startDate === e.endDateInclusive) return first + " " + month + " " + year;
    if (year === lastYear && start.getUTCMonth() === end.getUTCMonth()) return first + "–" + last + " " + month + " " + year;
    if (year === lastYear) return first + " " + month + " – " + last + " " + lastMonth + " " + year;
    return first + " " + month + " " + year + " – " + last + " " + lastMonth + " " + lastYear;
  }

  function shareText(event, language = "pt") {
    const e = requireEvent(event), lang = languageOf(language);
    const country = e.countryCode === "GB" ? (lang === "en" ? "United Kingdom" : "Reino Unido") : "Portugal";
    return [e.title, dateLabel(e, lang), e.venue + ", " + e.city + " · " + country,
      (lang === "en" ? "Organiser: " : "Organização: ") + e.organiser,
      (lang === "en" ? "Source checked on " : "Fonte consultada em ") + e.capturedOn,
      lang === "en" ? "Confirm opening times and tickets with the organiser." : "Confirma horários e bilhetes com o organizador.",
      e.sourceURL].join("\n");
  }

  const escapeCalendar = (value) => String(value).replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
  function foldCalendar(line) {
    const lines = []; let current = "", size = 0;
    for (const character of line) {
      const bytes = encoder.encode(character).length;
      if (size + bytes > 75) { lines.push(current); current = " "; size = 1; }
      current += character; size += bytes;
    }
    lines.push(current); return lines.join("\r\n");
  }
  function calendar(event, language = "pt") {
    const e = requireEvent(event), end = day(e.endDateInclusive), lang = languageOf(language);
    end.setUTCDate(end.getUTCDate() + 1);
    const compact = (value) => value.replace(/-/g, "");
    const endValue = String(end.getUTCFullYear()).padStart(4, "0") + String(end.getUTCMonth() + 1).padStart(2, "0") + String(end.getUTCDate()).padStart(2, "0");
    // capturedOn has day precision: noon UTC is deterministic export metadata,
    // not a claim about the verification time or the event's opening hours.
    const description = lang === "en"
      ? "Personal calendar bookmark; not a booking, registration or invitation. Third-party event.\n" +
      "Dates checked on " + e.capturedOn + ". Opening times are not included.\n" +
      "Confirm opening times and tickets with the organiser.\nOrganiser: " + e.organiser +
      "\nOfficial source: " + e.sourceURL + "\nThis file does not update automatically."
      : "Marcador pessoal; não é uma reserva, inscrição ou convite. Evento de terceiros.\n" +
      "Datas verificadas em " + e.capturedOn + ". Horários não incluídos.\n" +
      "Confirma horários e bilhetes com o organizador.\nOrganização: " + e.organiser +
      "\nFonte oficial: " + e.sourceURL + "\nEste ficheiro não se atualiza automaticamente.";
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Joao Collectibles//Community bookmarks//" + lang.toUpperCase(), "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VEVENT", "UID:" + e.id + "@collectibles.local", "DTSTAMP:" + compact(e.capturedOn) + "T120000Z", "SEQUENCE:" + e.calendarSequence,
      "DTSTART;VALUE=DATE:" + compact(e.startDate), "DTEND;VALUE=DATE:" + endValue,
      "SUMMARY:" + escapeCalendar(e.title), "LOCATION:" + escapeCalendar(e.venue + ", " + e.city), "DESCRIPTION:" + escapeCalendar(description),
      "URL:" + e.sourceURL, "STATUS:CONFIRMED", "TRANSP:TRANSPARENT", "END:VEVENT", "END:VCALENDAR"].map(foldCalendar).join("\r\n") + "\r\n";
  }

  return Object.freeze({ safeSourceURL, validEvents, filterEvents, dateLabel, shareText, calendar });
})();
if (typeof module !== "undefined" && module.exports) module.exports = CommunityModel;
