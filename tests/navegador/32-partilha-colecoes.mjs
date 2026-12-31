import { KEY, ready, typeAdd } from './apoio/lib.mjs';
import { pick, until } from './29-colecoes-separadas.mjs';
const link = async (p) => { await p.evaluate(() => { document.querySelector('#share').open = true; }); await p.click('#sharebtn'); await p.waitForSelector('#sharelink'); await p.waitForFunction(() => /enviada/.test(document.getElementById('shareout').textContent)); return new URL(await p.inputValue('#sharelink')).hash; };
export default { sharing: true, title: 'Partilha: cada coleção tem o seu link; os links antigos do Ídolos continuam a abrir o Ídolos', async run(t) {
  const p = await t.open(); await typeAdd(p, '5 12x2'); await until(p, KEY, { 5: 1, 12: 2 }); const h1 = await link(p); t.match(h1, /^#ver=[a-f0-9]{24}$/, 'o link do Ídolos tem a forma de sempre');
  await pick(p, 'mundial26'); const every = await p.evaluate(() => [...document.querySelectorAll('.sechead.team')].map((x) => x.dataset.fold)); await typeAdd(p, every.map((c) => c === 'FWC' ? 'FWC 00-19' : c + ' 1-20').join(' ')); await p.waitForFunction(() => /980 de 980/.test(document.getElementById('count').textContent)); const h2 = await link(p); t.match(h2, /&c=mundial26$/, 'o do Mundial diz qual é');
  await p.click('#colbtn'); await p.click('#colnew summary'); await p.fill('#colname', 'Liga & Taça'); await p.fill('#colsize', '50'); await Promise.all([p.waitForNavigation(), p.click('#colform [type=submit]')]); await ready(p); await typeAdd(p, '3 4'); await p.waitForTimeout(400); const h3 = await link(p);
  const m = await t.open({ hash: h2, noReady: true }); m.setDefaultTimeout(6000); await m.waitForFunction(() => /980 de 980/.test(document.getElementById('count').textContent)); t.eq(await m.textContent('#who'), 'Mundial 2026', 'a mãe vê o Mundial inteiro');
  await m.evaluate((h) => { location.hash = h; }, h1); await m.waitForFunction(() => document.querySelectorAll('.slot.have').length === 2); t.eq(await m.textContent('#coltitle'), 'Ídolos 2026-27', 'e o Ídolos pelo link antigo');
  await m.evaluate((h) => { location.hash = h; }, h3); await m.waitForFunction(() => document.querySelectorAll('.slot').length === 50 && document.querySelectorAll('.slot.have').length === 2); t.eq(await m.textContent('#coltitle'), 'Liga & Taça', 'e a coleção juntada em casa');
  await Promise.all([m.waitForNavigation(), m.click('#viewback')]); await ready(m); t.eq(await m.locator('#follows [data-follow]').count(), 3, 'segue as três'); 
  t.eq(await m.evaluate(() => Object.keys(localStorage).filter((k) => /-moves$/.test(k))), [], 'ver não grava álbuns');
} };
