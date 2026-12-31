import { KEY, ready, typeAdd, ownedOf } from './apoio/lib.mjs';
import { pick, saved, until, ready2 } from './29-colecoes-separadas.mjs';
const WC = 'mundial-2026-album-moves';
export default { title: 'Coleções: cópias, listas e recibos só entram na coleção certa', async run(t) {
  const p = await t.open(); await typeAdd(p, '5 12x2'); await until(p, KEY, { 5: 1, 12: 2 });
  const ic = await p.inputValue('#bktext'), il = await p.inputValue('#swap');
  await typeAdd(p, 'BRA 5'); await p.waitForTimeout(300); t.match(await p.textContent('#live'), /Mundial 2026/, '«BRA 5» no Ídolos avisa'); t.eq(ownedOf(await saved(p, KEY)), { 5: 1, 12: 2 }, 'e não junta a carta 5');
  await pick(p, 'mundial26'); await typeAdd(p, 'POR 1-12 5x2 MEX 20 00'); const w = Object.fromEntries([...Array(12)].map((_, i) => ['POR ' + (i + 1), 1])); w['POR 5'] = 3; w['MEX 20'] = 1; w['00'] = 1; t.eq(await until(p, WC, w), w, 'juntar');
  const wc = await p.inputValue('#bktext'), wl = await p.inputValue('#swap');
  t.eq(wc, 'Mundial 2026 · cópia: 00 · MEX 20 · POR 1-4 5x3 6-12', 'cópia curta'); t.match(wl, /^Mundial 2026\nRepetidos: POR 5 ×2\nFaltam \(966 de 980\): FWC 1-19 · MEX 1-19 · RSA 1-20/, 'lista de trocas');
  for (const [txt, box] of [[ic, '#quickadd'], [il, '#quickadd']]) { await p.fill('#quickadd', ''); await typeAdd(p, txt.replace(/\n/g, ' · ')); await p.waitForTimeout(200); }
  t.eq(await until(p, WC, w), w, 'textos do Ídolos não entram no Mundial');
  await p.evaluate(() => { for (const d of document.querySelectorAll('#history')) d.open = true; }); await p.fill('#rsttext', ic); await p.click('#rstcheck'); t.match(await p.textContent('#rstout'), /da coleção Ídolos/, 'a cópia do Ídolos é recusada aqui');
  await typeAdd(p, 'POR 13'); await until(p, WC, { ...w, 'POR 13': 1 }); await p.fill('#rsttext', wc); await p.click('#rstcheck'); await p.click('#rstgo'); t.eq(await until(p, WC, w), w, 'a cópia certa repõe exatamente');
  await pick(p, 'idolos'); await p.evaluate(() => { document.querySelector('#history').open = true; document.querySelector('#swapper').open = true; document.querySelector('#pastebox').open = true; });
  await p.fill('#rsttext', wc); await p.click('#rstcheck'); t.match(await p.textContent('#rstout'), /da coleção Mundial 2026/, 'a cópia do Mundial é recusada no Ídolos');
  await p.fill('#friend', wl); t.match(await p.textContent('#qrstatus'), /da coleção Mundial 2026/, 'a lista do Mundial também');
  t.eq(ownedOf(await saved(p, KEY)), { 5: 1, 12: 2 }, 'Ídolos igual');
} };
