import fs from 'node:fs'; import path from 'node:path';
import { KEY, SITE, openTool, typeAdd, waitOwned } from './apoio/lib.mjs';
// Start with the confirmed main collection; the extras arrive later and nothing already kept changes.
const CATS = 'colecoes-catalogos-v1', EFL = 'cat_paniniefl2627gb', WC = 'cat_paninifwc26axl', now = JSON.parse(fs.readFileSync(path.join(SITE, 'catalogos/' + EFL + '.json'), 'utf8'));
const base = new Set(now.sections.filter((s) => s.kind === 'base').map((s) => s.id));
const first = { ...now, revision: 1, sections: now.sections.filter((s) => base.has(s.id)), cards: now.cards.filter((c) => base.has(c.section)) };
const card = (id) => `#library-list [data-library-entry="${id}"]`, get = (p, k) => p.evaluate((x) => localStorage.getItem(x), k), albums = async (p) => JSON.parse(await get(p, CATS) || '[]').map((c) => c.id + '@' + c.revision);
const ready = async (p) => { await p.click('#library-open'); await p.waitForFunction(() => /^96 /.test(document.getElementById('library-count').textContent)); await p.evaluate(() => { const b = document.getElementById('library-ready'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); };
const confirm = async (p) => { await p.waitForSelector('#catconfirm'); const text = await p.textContent('#catreview'); await Promise.all([p.waitForNavigation(), p.click('#catconfirm')]); await p.waitForSelector('#sections .sechead'); return text; };

export default { title: 'Começar com a coleção principal; os extras chegam depois e nada do que já existe muda', async run(t) {
  const p = await t.open({ width: 390 }); p.setDefaultTimeout(8000); await typeAdd(p, '5 10x2'); await waitOwned(p, { 5: 1, 10: 2 }); const idolos = await get(p, KEY);

  // An album started when only the main list was confirmed.
  await p.click('#colbtn'); await openTool(p, 'catfile'); await p.setInputFiles('#catfile', { name: 'efl.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(first)) }); await confirm(p);
  t.eq(await albums(p), [EFL + '@1'], 'o álbum começa só com a coleção principal'); t.match(await p.textContent('#count'), /0\s*de 772/, '772 números para colecionar');
  await typeAdd(p, '1; 2x3; 678a-746a'); await p.waitForFunction((k) => /678a-746a/.test(localStorage.getItem(k)), 'colecao-' + EFL + '-moves');
  await openTool(p, 'pcodes'); await p.fill('#pcodes', '2'); await p.fill('#pwho', 'Rui'); await p.press('#pwho', 'Enter'); await p.waitForFunction(() => /Rui/.test(document.getElementById('plist').textContent));
  const kept = [await get(p, 'colecao-' + EFL + '-moves'), await get(p, 'colecao-' + EFL + '-prometidas')];

  // The list with the extras: offered as an update of the same album, never as a second one, and only after a yes.
  await ready(p); t.eq(await p.textContent(card('lib_paniniefl202627') + ' [data-library-action]'), 'Rever atualização', 'a mesma coleção, como atualização');
  await p.click(card('lib_paniniefl202627') + ' [data-library-action]'); await p.waitForSelector('#catconfirm'); t.eq(await albums(p), [EFL + '@1'], 'nada muda antes do sim'); await confirm(p);
  t.eq(await albums(p), [EFL + '@2'], 'continua a ser um só álbum'); t.match(await p.textContent('#count'), /de 784/, 'com os 12 opcionais');
  t.eq([await get(p, 'colecao-' + EFL + '-moves'), await get(p, 'colecao-' + EFL + '-prometidas')], kept, 'quantidades, repetidos e reserva iguais, carácter a carácter');
  await typeAdd(p, 'SI01'); await p.waitForFunction((k) => /SI01/.test(localStorage.getItem(k)), 'colecao-' + EFL + '-moves');

  // The World Cup cards: 630 main cards at once, the rest kept apart and named.
  await ready(p); await p.fill('#library-query', 'mundial 2026 adrenalyn'); let wc = card('lib_paniniworldcupadrenalyn2026'); if (!await p.locator(wc).count()) await p.fill('#library-query', 'adrenalyn');
  const text = await p.textContent(wc); t.match(text, /Coleção principal pronta; extras por confirmar/, 'diz que se pode começar'); t.match(text, /Confirmada por: /, 'diz quem confirma'); t.match(text, /Ainda por confirmar: [^.]*24/, 'e o que falta');
  await p.click(wc + ' [data-library-action]'); await confirm(p); t.eq(await albums(p), [EFL + '@2', WC + '@1'], 'dois álbuns, sem repetidos');
  await typeAdd(p, '1; 630; U01; DB24; FTS80'); await p.waitForFunction((k) => /FTS80/.test(localStorage.getItem(k)), 'colecao-' + WC + '-moves');
  const held = JSON.parse(await get(p, 'colecao-' + WC + '-moves')).flatMap((m) => Object.keys(m.add || {})).sort(); t.eq(held, ['1', '630', 'DB24', 'FTS80', 'U01'], 'os códigos impressos funcionam');
  t.eq(await get(p, KEY), idolos, 'o primeiro álbum não mudou nem um carácter');
} };
