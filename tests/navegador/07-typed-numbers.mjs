import { typeAdd, waitOwned, owned, ui } from './apoio/lib.mjs';

export default {
  title: 'Caixa de números: pré-visualização, quantidades altas (12x11), números que não existem',
  async run(t) {
    const p = await t.open();
    await p.fill('#quickadd', '50 12x11 999');
    await p.waitForTimeout(150);
    const prev = (await p.textContent('#quickprev')).replace(/\s+/g, ' ');
    t.match(prev, /12\s*nova · fica ×11/, 'preview says card 12 will be ×11');
    t.match(prev, /999\s*não existe nesta coleção/, 'preview flags 999');
    t.eq(await p.$$eval('#sections .slot.preview', (xs) => xs.map((x) => x.dataset.code)), ['12', '50'], 'the cards about to be added are outlined in the album');
    await p.press('#quickadd', 'Enter');
    t.eq(await waitOwned(p, { 12: 11, 50: 1 }), { 12: 11, 50: 1 }, '12x11 saves eleven copies');
    t.eq(await p.inputValue('#quickadd'), '', 'the box is cleared after adding');
    t.eq(await p.$$eval('#sections .slot.preview', (xs) => xs.length), 0, 'the outline is cleared after adding');
    await typeAdd(p, '77-80 S3 AU-2 5P');
    const exp = { 12: 11, 50: 1, 77: 1, 78: 1, 79: 1, 80: 1, S3: 1, 'AU-2': 1, '5P': 1 };
    t.eq(await waitOwned(p, exp), exp, 'ranges, specials, autographs and Power codes are understood');
    await typeAdd(p, '999 0 253');
    await p.waitForTimeout(300);
    t.eq(await owned(p), exp, 'numbers outside the collection add nothing');
    t.match((await ui(p)).live, /Não são desta coleção/, 'and the person is told');
  },
};
