// ---- Reviewed news file: decides if a copy may be shown. No network and no storage here ----
const InformationFeed = (() => {
  "use strict";
  const STATES = ["discovered", "publisher_confirmed", "release_announced", "released", "checklist_complete", "images_verified", "importable"];
  const MARKETS = ["GB", "PT"], DATES = { unknown: null, year: /^20\d\d$/, month: /^20\d\d-(?:0[1-9]|1[0-2])$/, day: /^20\d\d-\d\d-\d\d$/ };
  const record = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  const text = (x, max) => typeof x === "string" && !!x.trim() && x.length <= max;
  const day = (x) => typeof x === "string" && DATES.day.test(x) && !isNaN(Date.parse(x + "T12:00:00Z")) && new Date(x + "T12:00:00Z").toISOString().slice(0, 10) === x;
  const markets = (x) => Array.isArray(x) && x.length > 0 && new Set(x).size === x.length && x.every((m) => MARKETS.includes(m));
  const unique = (list) => new Set(list.map((x) => x.id)).size === list.length;
  function release(c) {
    if (!record(c) || !/^lib_[a-z0-9]{3,80}$/.test(c.id) || !text(c.title, 180) || !text(c.publisher, 100) || !markets(c.markets) || !day(c.checked_on)) return false;
    if (!CommunityModel.safeSourceURL(c.source_url) || !record(c.states) || !STATES.every((s) => typeof c.states[s] === "boolean")) return false;
    if (!record(c.release) || !Object.hasOwn(DATES, c.release.precision)) return false;
    if (c.release.precision === "day" ? !day(c.release.value) : c.release.precision === "unknown" ? c.release.value !== null : !DATES[c.release.precision].test(c.release.value)) return false;
    return ["note", "note_en"].every((k) => text(c[k], 1200));
  }
  // The whole file or nothing: a bad record must never look like a cancelled event. `revision` is the newest one already on this phone.
  function read(x, { revision, today }) {
    if (!record(x) || x.schema_version !== 1 || x.feed_id !== "collectibles-uk-pt" || !Number.isSafeInteger(x.revision) || x.revision < revision) return null;
    if (!markets(x.editorial_scope) || !day(x.last_successful_source_check) || x.last_successful_source_check > today) return null;
    if (!Array.isArray(x.events) || !Array.isArray(x.collections) || x.events.length > 1000 || x.collections.length > 1000) return null;
    const events = CommunityModel.validEvents(x.events);
    if (events.length !== x.events.length || !x.collections.every(release) || !unique(x.collections)) return null;
    return { revision: x.revision, checkedOn: x.last_successful_source_check, events, collections: x.collections };
  }
  function byMarket(list, market) {
    if (market !== "all" && !MARKETS.includes(market)) throw new TypeError("Unknown market filter.");
    return list.filter((c) => market === "all" || c.markets.includes(market));
  }
  return { read, byMarket };
})();
