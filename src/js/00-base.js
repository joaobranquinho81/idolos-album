// ---- Small helpers used everywhere ----
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();   // no accents, capitals
const range = (a, b, f) => Array.from({ length: b - a + 1 }, (_, i) => f(a + i));
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const countOf = (codes) => codes.reduce((m, c) => ((m[c] = (m[c] || 0) + 1), m), {});
const sumOf = (counts) => Object.values(counts).reduce((a, n) => a + n, 0);
const sameCounts = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const waLink = (text) => "https://wa.me/?text=" + encodeURIComponent(text);
const say = (text) => { $("live").textContent = text; };
const shortTime = (when) => { const d = new Date(when); return isNaN(d) ? "" : d.toLocaleString("pt-PT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
async function copyText(text, status) {
  try { await navigator.clipboard.writeText(text); status.textContent = "Copiado."; return true; }
  catch (e) { status.textContent = "Seleciona o texto e copia-o."; return false; }
}
// Reading the phone's storage never stops the page: a missing or damaged entry gives `empty`.
const readJson = (key, empty) => { try { return JSON.parse(localStorage.getItem(key)) ?? empty; } catch (e) { return empty; } };
const tryWrite = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } };
