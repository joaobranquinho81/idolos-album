import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
// Helpers shared by the tests. Tests look at what a person sees (the page) and at what is really saved
// (localStorage), never at the page's private variables.
import * as pw from 'playwright';
export { pw };

// Where this copy of the app keeps the album is written in its own page.
export const SITE = (process.argv.find((x) => x.startsWith('--site=')) || '').slice(7) || fileURLToPath(new URL('../../../app', import.meta.url));
export const PREFS = fs.readFileSync(SITE + '/index.html', 'utf8').match(/storeKey: "([\w-]+)"/)[1];
export const SHARES = /sync: true/.test(fs.readFileSync(SITE + '/index.html', 'utf8'));   // the published app has no sharing
export const KEY = PREFS + '-moves';   // the saved collection: a list of moves

const R = (a, z, f) => Array.from({ length: z - a + 1 }, (_, i) => f(a + i));
export const SECTIONS = {
  cards: R(1, 252, String),
  special: ['F1', ...R(1, 9, (n) => 'S' + n), ...R(1, 3, (n) => 'BV' + n)],
  power: [...R(1, 18, (n) => n + 'P'), ...R(208, 225, (n) => n + 'P')],
  auto: R(1, 13, (n) => 'AU-' + n),
};
export const ALL = [...SECTIONS.cards, ...SECTIONS.special, ...SECTIONS.power, ...SECTIONS.auto]; // 314 codes, album order

// What a saved list means in every released version: adds minus removes of the moves that are not undone.
export function tally(moves) {
  const o = {};
  for (const m of moves) {
    if (!m || typeof m !== 'object' || m.undone) continue;
    for (const [c, n] of Object.entries(m.add || {})) o[c] = (o[c] || 0) + n;
    for (const [c, n] of Object.entries(m.remove || {})) o[c] = (o[c] || 0) - n;
  }
  return o;
}
// The cards held: totals above zero.
export function ownedOf(moves) { const o = tally(moves); for (const c of Object.keys(o)) if (!(o[c] > 0)) delete o[c]; return o; }
export const negatives = (moves) => Object.entries(tally(moves)).filter(([, n]) => n < 0).map(([c, n]) => c + ':' + n);

const sortKeys = (v) => Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v;
export const canon = (v) => JSON.stringify(sortKeys(v));

export const rawMoves = (page) => page.evaluate((k) => localStorage.getItem(k), KEY);
export async function moves(page) { const s = await rawMoves(page); return s ? JSON.parse(s) : []; }
export async function owned(page) { return ownedOf(await moves(page)); }
// Waits until what is saved equals `expected`; returns what is saved in the end (equal or not).
export async function waitOwned(page, expected, ms = 6000) {
  const want = canon(expected); const end = Date.now() + ms; let got;
  for (;;) { got = await owned(page); if (canon(got) === want || Date.now() > end) return got; await page.waitForTimeout(100); }
}

export async function ready(page) {
  await page.waitForSelector('#sections .slot', { timeout: 20000 });
  await page.waitForFunction(() => !/^(updated|atualizado)?$/.test(document.getElementById('updated').textContent.trim()), null, { timeout: 20000 }).catch(() => {});
}
export async function ui(page) {
  return page.evaluate(() => ({
    count: document.getElementById('count').textContent.replace(/\s+/g, ' ').trim(),
    sub: document.getElementById('subline').textContent.replace(/\s+/g, ' ').trim(),
    live: document.getElementById('live').textContent.trim(),
    updated: document.getElementById('updated').textContent.trim(),
    tiles: [...document.querySelectorAll('#sections .slot')].map((x) => x.dataset.code),
    have: [...document.querySelectorAll('#sections .slot.have')].map((x) => x.dataset.code),
    sections: [...document.querySelectorAll('#sections .sechead small')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
  }));
}
export const tile = (page, code) => page.evaluate((c) => {
  const x = document.querySelector('#sections .slot[data-code="' + CSS.escape(c) + '"]'); if (!x) return null;
  return { have: x.classList.contains('have'), badge: x.querySelector('b')?.textContent || '', minus: !!x.querySelector('.minus'), state: x.querySelector('.front-state')?.textContent || '', cls: x.className };
}, String(code));

// Typing numbers in the box above the album and pressing Juntar.
export async function typeAdd(page, text) { await page.fill('#quickadd', text); await page.press('#quickadd', 'Enter'); }
// A tap and a minus sent straight to the page, one right after the other: same handlers as a finger, no waiting in between.
export const domTap = (page, ...codes) => page.evaluate((cs) => { for (const c of cs) document.querySelector('#sections .slot[data-code="' + CSS.escape(c) + '"]').click(); }, codes.map(String));
export const domMinus = (page, ...codes) => page.evaluate((cs) => { for (const c of cs) document.querySelector('#sections .slot[data-code="' + CSS.escape(c) + '"] .minus').click(); }, codes.map(String));
async function centre(page, code) {
  await page.evaluate((c) => document.querySelector('#sections .slot[data-code="' + CSS.escape(c) + '"]').scrollIntoView({ block: 'center', behavior: 'instant' }), String(code));
  await page.waitForTimeout(150);
  const b = await page.locator('#sections .slot[data-code="' + code + '"]').boundingBox();
  return { x: b.x + b.width / 2, y: b.y + Math.min(b.height * 0.35, b.height - 8) };
}
// A real pointer tap (mouse), with the card scrolled to the middle of the screen first.
export async function tap(page, code) { const pt = await centre(page, code); await page.mouse.click(pt.x, pt.y); }
// Press and hold, as a finger would.
export async function hold(page, code, ms = 800) { const pt = await centre(page, code); await page.mouse.move(pt.x, pt.y); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); await page.waitForTimeout(150); }
export const openTool = (page, id) => page.evaluate((i) => { const d = document.getElementById(i); for (let q = d; q; q = q.parentElement) if (q.tagName === 'DETAILS') q.open = true; d.scrollIntoView({ block: 'start', behavior: 'instant' }); }, id);

// Small seeded random generator, so "random" collections are the same on every run.
export function rng(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
export function pick(rand, list, n) { const a = list.slice(); const out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(rand() * a.length), 1)[0]); return out; }

// A made-up collection saved in the exact shape the released versions write: 90 numbered + 1 special + 10 Power
// = 101 different cards, one copy each, plus the kinds of history a real album has (an add that was taken back,
// an undone entry, a swap, a batch from photos). Used to prove a new version reads an existing album unchanged.
export function oldAlbumFixture(seed = 20261230) {
  const rand = rng(seed);
  const numbered = pick(rand, SECTIONS.cards, 90).sort((a, b) => a - b);
  const special = pick(rand, SECTIONS.special, 1);
  const power = pick(rand, SECTIONS.power, 10);
  const others = SECTIONS.cards.filter((c) => !numbered.includes(c));
  const [gone, undone1, undone2, swappedAway] = pick(rand, others, 4);
  let t = Date.parse('2026-12-29T16:00:00.000Z'); let k = 0;
  const stamp = () => { t += 61000 + Math.floor(rand() * 600000); return new Date(t).toISOString(); };
  const id = () => 'l' + (t + k++).toString(36) + Math.floor(rand() * 1679616).toString(36).padStart(4, '0');
  const map = (codes) => Object.fromEntries(codes.map((c) => [c, 1]));
  const mk = (m) => { const at = stamp(); return { ...m, id: id(), at, undone: false }; };
  const moves = [];
  moves.push(mk({ type: 'typed', add: map([...numbered.slice(0, 40), swappedAway]), note: 'escritas' }));
  moves.push(mk({ type: 'taps', add: map(numbered.slice(40, 62)), remove: {}, note: '' }));
  moves.push(mk({ type: 'taps', add: map([gone]), remove: {}, note: '' }));
  moves.push(mk({ type: 'taps', add: {}, remove: map([gone]), note: '' }));
  moves.push({ ...mk({ type: 'typed', add: map([undone1, undone2]), note: 'escritas' }), undone: true });
  moves.push(mk({ type: 'photos', add: map(numbered.slice(62, 72)), photos: {}, note: '10 cartas de fotografias' }));
  moves.push(mk({ type: 'swap', add: map([numbered[72]]), remove: map([swappedAway]), note: '' }));
  moves.push(mk({ type: 'taps', add: map([...numbered.slice(73), ...special, ...power]), remove: {}, note: '' }));
  const expectOwned = map([...numbered, ...special, ...power]);
  const prefs = { goal: '252', filter: 'all', lang: 'pt', q: '', friend: '', fm: 'spares', dget: '', dgive: '', addtype: '', folded: { auto: true } };
  return { moves, raw: JSON.stringify(moves), expectOwned, prefs, missingNumbered: others.filter((c) => ![gone, undone1, undone2, swappedAway].includes(c)) };
}
