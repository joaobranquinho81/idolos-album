import fs from 'node:fs';
import { hold, openTool, ownedOf } from './apoio/lib.mjs'; import { picture, choose, photoIn, waitPhoto, openWorld, openPortugal } from './41-minhas-fotografias.mjs';
const MK = 'mundial-2026-album-moves';
const add = async (p, text) => { await p.fill('#quickadd', text); await p.press('#quickadd', 'Enter'); await p.waitForTimeout(500); };
const shoot = async (p, code, colour) => { await hold(p, code); await choose(p, await picture(p, 900, 1200, colour)); await p.waitForSelector('#vcrop'); await p.click('#vkeep'); await waitPhoto(p, code); await p.waitForFunction(() => !document.getElementById('vkeep').disabled); await p.click('#vclose'); };
// Every photograph kept on this phone: key and exact bytes.
const kept = (p) => p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('colecoes-fotografias', 1); r.onupgradeneeded = () => r.result.createObjectStore('fotos'); r.onsuccess = () => { const s = r.result.transaction('fotos').objectStore('fotos'), k = s.getAllKeys(), v = s.getAll(); v.onsuccess = async () => { const o = {}; for (const [i, key] of k.result.entries()) if (v.result[i] instanceof Blob) o[key] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await v.result[i].arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16); r.result.close(); ok(o); }; }; }));
const quantities = (p) => p.evaluate((k) => localStorage.getItem(k), MK).then((s) => ownedOf(JSON.parse(s || '[]')));
const give = async (p, text) => { await openTool(p, 'fullfile'); await p.setInputFiles('#fullfile', { name: 'copia.txt', mimeType: 'text/plain', buffer: Buffer.from(text) }); await p.waitForFunction(() => document.getElementById('fullout').textContent.trim()); return p.textContent('#fullout'); };
const restore = async (p) => { await Promise.all([p.waitForNavigation(), p.click('#fullgo')]); await p.waitForSelector('.sechead,.slot'); };
export default { title: 'Cópia completa com as minhas fotografias: noutro telemóvel volta tudo igual; ficheiros estragados não mudam nada', async run(t) {
  const a = await t.open(); a.setDefaultTimeout(8000);
  if (/photos: false/.test(await a.content())) { t.note('esta cópia não usa fotografias próprias'); return; }
  await openWorld(a); await add(a, 'POR 5x2 6 9 BRA 1'); await openPortugal(a); await shoot(a, 'POR 5', '#d01020'); await shoot(a, 'POR 6', '#10a040');
  await openTool(a, 'fullsave'); t.match(await a.textContent('#history'), /fotografias/i, 'a página diz que as fotografias vão'); const [file] = await Promise.all([a.waitForEvent('download'), a.click('#fullsave')]);
  const text = fs.readFileSync(await file.path(), 'utf8'), json = JSON.parse(text), was = await kept(a), owned = await quantities(a);
  t.eq(Object.keys(was).sort(), ['mundial-2026-album|POR 5', 'mundial-2026-album|POR 6'], 'duas fotografias guardadas'); t.eq(Object.keys(json.photos.mundial26).sort(), ['POR 5', 'POR 6'], 'e as duas no ficheiro');

  // Another phone, empty.
  const b = await t.open(); b.setDefaultTimeout(8000); t.eq(await kept(b), {}, 'o outro telemóvel começa sem nada');
  t.match(await give(b, text), /2 fotografias/, 'antes de repor, diz quantas fotografias vêm'); t.eq(await kept(b), {}, 'ver o ficheiro não guarda nada'); await restore(b);
  t.eq(await kept(b), was, 'as fotografias são as mesmas, byte a byte'); t.eq(await quantities(b), owned, 'e as quantidades também'); await openWorld(b); await openPortugal(b); t.ok(await waitPhoto(b, 'POR 5') && await waitPhoto(b, 'POR 6'), 'aparecem no álbum');

  // A phone that already has photographs of its own: they stay, the ones in the file take the place of the same card, and undoing brings all back.
  const c = await t.open(); c.setDefaultTimeout(8000); await openWorld(c); await add(c, 'POR 6 7'); await openPortugal(c); await shoot(c, 'POR 6', '#e0c000'); await shoot(c, 'POR 7', '#a000c0'); const mine = await kept(c), had = await quantities(c);
  await give(c, text); await restore(c); const now = await kept(c); t.eq(now, { ...mine, ...was }, 'junta sem perder a do POR 7'); t.eq(await quantities(c), owned, 'quantidades do ficheiro');
  await openTool(c, 'fullundo'); await Promise.all([c.waitForNavigation(), c.click('#fullundo')]); await c.waitForSelector('.sechead'); t.eq(await kept(c), mine, 'desfazer repõe as fotografias de antes, byte a byte'); t.eq(await quantities(c), had, 'e as quantidades de antes');

  // Damaged files: refused whole, nothing changes.
  const state = async () => [await kept(c), await c.evaluate(() => JSON.stringify(Object.entries({ ...localStorage }).filter(([k]) => /moves|prometidas|minhas|catalogos/.test(k)).sort()))], safe = await state();
  const bad = (change) => { const x = JSON.parse(text); change(x); return JSON.stringify(x); };
  for (const [name, body] of [['cortado a meio', text.slice(0, text.length * .6)], ['fotografia que não é imagem', bad((x) => { x.photos.mundial26['POR 5'] = Buffer.from('não é uma fotografia').toString('base64'); })], ['fotografia cortada', bad((x) => { x.photos.mundial26['POR 5'] = x.photos.mundial26['POR 5'].slice(0, 4000); })],
    ['código que não existe', bad((x) => { x.photos.mundial26['POR 99'] = x.photos.mundial26['POR 5']; })], ['coleção que não está no ficheiro', bad((x) => { x.photos.outra = x.photos.mundial26; })], ['texto em vez de lista', bad((x) => { x.photos = 'nada'; })], ['HTML escondido', bad((x) => { x.photos.mundial26['POR 5'] = '"><img src=x onerror=alert(1)>'; })]]) {
    t.match(await give(c, body), /estragado ou incompleto/, name + ': recusado'); t.eq(await state(), safe, name + ': nada mudou'); await c.evaluate(() => { document.getElementById('fullout').innerHTML = ''; });
  }
  // The phone has no room for the photographs: nothing changes, not even the quantities.
  await c.evaluate(() => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...x) { if (x[0] instanceof Blob) { this.transaction.abort(); return {}; } return put.apply(this, x); }; });
  await give(c, text); await c.click('#fullgo'); await c.waitForFunction(() => /espaço/.test(document.getElementById('fullout').textContent)); t.eq(await state(), safe, 'sem espaço para as fotografias: nada mudou'); await c.reload(); await c.waitForSelector('.sechead');
  // Room for the photographs but not for the quantities: the photographs go back too.
  await c.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/moves$/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
  await give(c, text); await c.click('#fullgo'); await c.waitForFunction(() => /espaço/.test(document.getElementById('fullout').textContent)); t.eq(await state(), safe, 'sem espaço para as quantidades: as fotografias voltam atrás');
  await c.reload(); await c.waitForSelector('.sechead'); t.eq(await state(), safe, 'e continua tudo igual depois de abrir outra vez');

  // A copy made before photographs existed still works and leaves the photographs alone.
  const old = JSON.parse(text); delete old.photos; t.ok(!/\d+ fotografias?/.test(await give(c, JSON.stringify(old))), 'uma cópia antiga não fala de fotografias'); await restore(c); t.eq(await kept(c), mine, 'uma cópia antiga não mexe nas fotografias'); t.eq(await quantities(c), owned, 'mas repõe as quantidades');
} };
