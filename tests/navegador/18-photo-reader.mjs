import fs from 'node:fs';
import path from 'node:path';
import { openTool, moves, waitOwned } from './apoio/lib.mjs';

export default {
  title: 'Leitor por fotografia: lê o número do verso, nada é gravado antes de confirmar',
  slow: true,
  async run(t) {
    const photo = t.fixture('back-5.jpg');
    if (!fs.existsSync(photo) || !fs.existsSync(path.join(t.siteDir, 'vendor', 'tesseract', 'worker.min.js'))) { t.note('skipped: test photo or reader files not present in this copy'); return; }
    const p = await t.open();
    await openTool(p, 'add');
    await p.setInputFiles('#photos', photo);
    await p.waitForFunction(() => /lida|lidas|não funciona/.test(document.getElementById('readstatus').textContent), null, { timeout: 240000 });
    t.match(await p.textContent('#readstatus'), /1 fotografia lida: 1 carta encontrada/, 'the reader finds one card in the photo');
    t.eq(await p.$$eval('.found input.num', (xs) => xs.map((x) => x.value)), ['5'], 'and reads its number: 5');
    t.eq(await moves(p), [], 'nothing is saved before the person confirms');
    await p.click('#addgo');
    t.eq(await waitOwned(p, { 5: 1 }), { 5: 1 }, 'after confirming, card 5 is added once');
  },
};
