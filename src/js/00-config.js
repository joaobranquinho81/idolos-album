// ---- What changes between the copies of the app. Filled in by construir.py ----
// storeKey: where the Ídolos album is kept on the phone (never change it in a copy already in use). sync: sharing with the family.
// language: "auto" follows the phone until a language is chosen; "pt" or "en" starts there. photos: own photographs of the cards.
const CONFIG = { storeKey: "idolos-album", sync: false, language: "auto", photos: true };
// The language of the page: the one chosen before, or the first of the phone's languages that the app speaks, or English.
LANGUAGE = (() => {
  try { const saved = localStorage.getItem(LANGUAGE_KEY); if (saved === "pt" || saved === "en") return saved; } catch (_) { /* reading may be blocked */ }
  if (typeof navigator !== "object") return "pt";
  const known = phoneLanguages().filter((tag) => typeof tag === "string").map((tag) => tag.toLowerCase().split(/[-_]/)[0]);
  if (!known.length) return "pt";
  return known.find((x) => x === "pt" || x === "en") || "en";
})();
