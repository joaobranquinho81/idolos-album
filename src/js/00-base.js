// ---- Portuguese or English. The source says every text in Portuguese; src/dados/ingles.json has the English of each one ----
// L("Trocar com ") gives the text in the language of the page. In a piece of HTML only the words are looked up, never the tags.
const LANGUAGE_KEY = "collectibles.language.v1", ENGLISH = {/*INGLES*/};
let LANGUAGE = "pt";
const locale = () => (LANGUAGE === "en" ? "en-GB" : "pt-PT");
// A copy of the app can start in one language (CONFIG.language); otherwise it follows the phone.
const phoneLanguages = () => (typeof CONFIG === "object" && ["pt", "en"].includes(CONFIG.language) ? [CONFIG.language] : navigator.languages || [navigator.language]);
const inEnglish = new Map();
const englishOf = (text) => text.replace(/\S(?:[\s\S]*\S)?/, (words) => ENGLISH[words.replace(/\s+/g, " ")] ?? words);
function L(text) {
  if (LANGUAGE !== "en") return text;
  if (!inEnglish.has(text)) inEnglish.set(text, String(text).replace(/^[^<>]*>|<[^>]*(?:>|$)|[^<]+/g, (piece) => /^<|>$|="/.test(piece)
    ? piece.replace(/((?:aria-label|placeholder|title|alt)=")([^"]*)/g, (all, name, words) => name + englishOf(words)) : englishOf(piece)));
  return inEnglish.get(text);
}

const titleOf = (c) => (c.own || c.catalogue ? c.title : L(c.title));      // names given by a person or a catalogue stay as they are

// ---- Small helpers used everywhere ----
// Every change of page goes through here. A step back in the history that is still on its way (29-voltar.js) would
// cancel it, so the page waits for that step, and no new one starts.
let pageLeaving = false, backOnItsWay = null;
// The entrance shows once for each time the app is opened (see 17-entrada.js).
const ENTERED_KEY = "collectibles.entered.v1";
function enteredAlbum() { try { sessionStorage.setItem(ENTERED_KEY, "1"); } catch (e) { /* the entrance shows again, nothing is lost */ } }
function reloadPage() {
  pageLeaving = true;
  enteredAlbum();                                      // the page comes back where the person was: in the album
  if (backOnItsWay) backOnItsWay.then(() => location.reload()); else location.reload();
}
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();   // no accents, capitals
const range = (a, b, f) => Array.from({ length: b - a + 1 }, (_, i) => f(a + i));
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const countOf = (codes) => codes.reduce((m, c) => ((m[c] = (m[c] || 0) + 1), m), {});
const sumOf = (counts) => Object.values(counts).reduce((a, n) => a + n, 0);
const sameCounts = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
let savedState = "";                                       // beside the title: "guardado neste telemóvel", "por guardar" …
const showState = (text) => { savedState = text; $("updated").textContent = L(text); };
const waLink = (text) => "https://wa.me/?text=" + encodeURIComponent(text);
let said = "";
const say = (text) => { said = text; $("live").textContent = L(text); };
const shortTime = (when) => { const d = new Date(when); return isNaN(d) ? "" : d.toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
async function copyText(text, status) {
  try { await navigator.clipboard.writeText(text); status.textContent = L("Copiado."); return true; }
  catch (e) { status.textContent = L("Seleciona o texto e copia-o."); return false; }
}
// Reading the phone's storage never stops the page: a missing or damaged entry gives `empty`.
const readJson = (key, empty) => { try { return JSON.parse(localStorage.getItem(key)) ?? empty; } catch (e) { return empty; } };
const tryWrite = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } };
