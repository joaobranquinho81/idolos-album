import fs from 'node:fs'; import path from 'node:path';
import { KEY, SITE, openTool, typeAdd, waitOwned } from './apoio/lib.mjs';
// The real library beside the page, as a person uses it on a phone.
const CATS = 'colecoes-catalogos-v1', FIFA = 'cat_paninififa365s2027', MOVES = 'colecao-' + FIFA + '-moves';
const fixture = JSON.parse(fs.readFileSync(path.join(SITE, 'catalogos/' + FIFA + '.json'), 'utf8'));
const library = async (p, total = 96) => { if (!await p.evaluate(() => document.getElementById('library').open)) await p.click('#library-open'); await p.waitForFunction((n) => document.getElementById('library-count').textContent.startsWith(n + ' '), total); };
const card = (id) => `#library-list [data-library-entry="${id}"]`, keep = (p) => p.evaluate(() => JSON.stringify(Object.entries({ ...localStorage }).filter(([k]) => !/colecao-aberta|colecoes-ui/.test(k)).sort()));
const albums = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]').map((c) => c.id + '@' + c.revision), CATS);
const add = async (p, id) => { await p.fill('#library-query', ''); await p.evaluate(() => { const b = document.getElementById('library-ready'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.click(card(id) + ' [data-library-action]'); await p.waitForSelector('#catconfirm'); };

export default { title: 'Coleções 2027: juntar só uma vez, outro separador, sem rede, cópia noutro telemóvel e 2 000 coleções', async run(t) {
  const p = await t.open({ width: 390 }), asked = []; p.setDefaultTimeout(8000); p.on('request', (r) => { if (/\/(diretorio|catalogos)\//.test(r.url())) asked.push(new URL(r.url()).pathname); });
  await typeAdd(p, '5 10x2'); await waitOwned(p, { 5: 1, 10: 2 }); const idolos = await p.evaluate((k) => localStorage.getItem(k), KEY);
  t.eq(asked, [], 'abrir o álbum não pede listas');
  await library(p); t.ok(asked.every((x) => /\/diretorio\//.test(x)), 'abrir a biblioteca não descarrega listas de cromos');
  const other = await t.open({ context: p.context() }); other.setDefaultTimeout(8000); await library(other); await add(other, 'lib_paninififa365stickers2027');   // the same review waits in another tab

  // A double tap makes one review, and one confirmation makes one album.
  await p.evaluate(() => { const b = document.getElementById('library-ready'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.evaluate((s) => { const b = document.querySelector(s); b.click(); b.click(); }, card('lib_paninififa365stickers2027') + ' [data-library-action]'); await p.waitForSelector('#catconfirm');
  t.eq(asked.filter((x) => x.includes(FIFA)).length, 1, 'dois toques pedem a lista uma vez'); t.match(await p.textContent('#catreview'), /FIFA 365 2027[\s\S]*501 códigos/, 'revisão antes de juntar'); t.eq(await albums(p), [], 'antes de confirmar nada mudou');
  await Promise.all([p.waitForNavigation(), p.evaluate(() => { const b = document.getElementById('catconfirm'); b.click(); b.click(); })]); await p.waitForSelector('#sections .sechead');
  t.eq(await albums(p), [FIFA + '@1'], 'um álbum'); t.match(await p.textContent('#count'), /0\s*de 501/, 'o total certo');
  await typeAdd(p, '1; 2; 2; 496'); await p.waitForFunction((k) => /496/.test(localStorage.getItem(k)), MOVES); const album = await p.evaluate((k) => localStorage.getItem(k), MOVES);

  // The other tab still shows its old review: confirming it adds nothing and empties nothing.
  await other.evaluate(() => document.getElementById('catconfirm')?.click()); await other.waitForTimeout(600);
  t.eq(await albums(p), [FIFA + '@1'], 'o outro separador não cria um segundo álbum'); t.eq(await p.evaluate((k) => localStorage.getItem(k), MOVES), album, 'nem mexe nos cromos'); await other.close();
  await library(p); await p.evaluate(() => { const b = document.getElementById('library-ready'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); t.eq(await p.textContent(card('lib_paninififa365stickers2027') + ' [data-library-action]'), 'Abrir o álbum', 'na biblioteca passa a abrir, não a juntar'); await p.click('#library-close');
  await openTool(p, 'catfile'); await p.setInputFiles('#catfile', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fixture)) }); await p.waitForFunction(() => document.getElementById('catreview').textContent.trim()); t.eq(await albums(p), [FIFA + '@1'], 'escolher o mesmo ficheiro também não duplica');

  // A full copy goes to another phone with its reservation, twice, and the result is the same.
  await p.reload(); await p.waitForSelector('#sections .sechead'); await openTool(p, 'pcodes'); await p.fill('#pcodes', '2'); await p.fill('#pwho', 'Rui'); await p.press('#pwho', 'Enter'); await p.waitForFunction(() => /Rui/.test(document.getElementById('plist').textContent));
  await openTool(p, 'fullsave'); const [file] = await Promise.all([p.waitForEvent('download'), p.click('#fullsave')]), from = await file.path();
  const q = await t.open({ width: 390 }); q.setDefaultTimeout(8000); const wanted = await p.evaluate(([a, b, c, d]) => [a, b, c, d].map((k) => localStorage.getItem(k)), [CATS, MOVES, 'colecao-' + FIFA + '-prometidas', KEY]);
  for (const time of ['primeira', 'segunda']) { await openTool(q, 'fullsave'); await q.setInputFiles('#fullfile', from); await q.waitForFunction(() => document.getElementById('fullout').textContent.trim()); if (await q.locator('#fullgo').count()) { await q.click('#fullgo'); await q.waitForTimeout(700); await q.goto((await t.site()).url); await q.waitForSelector('#sections .slot, #sections .sechead'); }
    t.eq(await albums(q), [FIFA + '@1'], time + ' reposição: um álbum'); }
  const sum = (raw) => { const n = {}; for (const m of JSON.parse(raw)) { if (m.undone) continue; for (const [c, k] of Object.entries(m.add || {})) n[c] = (n[c] || 0) + k; for (const [c, k] of Object.entries(m.remove || {})) n[c] = (n[c] || 0) - k; } return n; };
  const got = await q.evaluate(([a, b, c, d]) => [a, b, c, d].map((k) => localStorage.getItem(k)), [CATS, MOVES, 'colecao-' + FIFA + '-prometidas', KEY]);
  t.eq([sum(got[1]), sum(got[3])], [sum(wanted[1]), sum(wanted[3])], 'as quantidades são as mesmas, sem dobrar'); t.eq(JSON.parse(got[2]).map((x) => [x.who, x.code, x.n]), JSON.parse(wanted[2]).map((x) => [x.who, x.code, x.n]), 'a reserva também');
  t.eq(await p.evaluate((k) => localStorage.getItem(k), KEY), idolos, 'o álbum que já existia não mudou nem um carácter');

  // No network, wrong answers, and two thousand collections.
  const r = await t.open({ width: 390 }); r.setDefaultTimeout(8000); const before = await keep(r);
  await r.route(/\/(diretorio|catalogos)\//, (x) => x.abort()); await library(r, 12); await r.waitForFunction(() => /Só está visível|parte da biblioteca/i.test(document.getElementById('library-message').textContent));
  t.eq(await r.locator('#library-list [data-library-entry]').count(), 12, 'sem rede ficam as coleções que vêm na app'); await r.click(card('lib_paninififa365stickers2027') + ' [data-library-action]');
  await r.waitForFunction((s) => /Nada foi alterado/.test(document.querySelector(s).textContent), card('lib_paninififa365stickers2027')); t.eq(await keep(r), before, 'uma lista que falha não muda nada'); await r.close();
  const big = await t.open({ width: 390 }); big.setDefaultTimeout(8000); const one = JSON.parse(fs.readFileSync(path.join(SITE, 'diretorio', JSON.parse(fs.readFileSync(path.join(SITE, 'diretorio/indice.json'))).pages[0]))).entries[0], names = Array.from({ length: 40 }, (_, i) => `pagina-${i + 1}-${String(i).padStart(12, '0')}.json`);
  await big.route(/\/diretorio\//, (x) => { const name = x.request().url().split('/').pop(), i = names.indexOf(name); return x.fulfill({ contentType: 'application/json', body: JSON.stringify(i < 0 ? { schemaVersion: 1, updatedOn: '2027-01-01', total: 2000, pages: names } : { schemaVersion: 1, updatedOn: '2027-01-01', entries: Array.from({ length: 50 }, (_, k) => ({ ...one, id: `lib_inventada${i * 50 + k}`, title: `Coleção inventada ${i * 50 + k}` })) }) }); });
  await library(big, 2012); t.eq(await big.locator('#library-list [data-library-entry]').count(), 24, 'com 2 012 coleções só desenha 24');
  const ms = await big.evaluate(() => { const box = document.getElementById('library-query'), t0 = performance.now(); for (const x of ['i', 'inventada 1', 'inventada 1999']) { box.value = x; box.dispatchEvent(new Event('input', { bubbles: true })); } return Math.round((performance.now() - t0) / 3); });
  t.note('procurar em 2 012 coleções: ' + ms + ' ms'); t.ok(ms < 300, 'procurar continua rápido: ' + ms + ' ms'); t.eq(await big.locator('#library-list [data-library-entry]').count(), 1, 'encontra a certa');
  t.ok(await big.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'cabe no telemóvel');
} };
