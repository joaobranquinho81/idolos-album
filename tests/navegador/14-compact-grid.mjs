import { PREFS, typeAdd, waitOwned, domTap, domMinus, ready } from './apoio/lib.mjs';

const shape = (page) => page.evaluate(() => {
  const g = document.querySelector('#sections .grid'); const s = document.querySelector('#sections .slot');
  return { compact: document.getElementById('sections').classList.contains('compact'), cols: getComputedStyle(g).gridTemplateColumns.split(' ').length,
    height: document.documentElement.scrollHeight, tileW: Math.round(s.getBoundingClientRect().width), btn: document.getElementById('gridbtn').textContent.trim(),
    overflow: document.documentElement.scrollWidth - innerWidth };
});

export default {
  title: 'Grelha compacta: botão, colunas, comprimento da página, toques e escolha guardada',
  async run(t) {
    const p = await t.open({ width: 360, height: 740 });
    await typeAdd(p, '1 2 4 5x2 7 9x3 12 14');
    await waitOwned(p, { 1: 1, 2: 1, 4: 1, 5: 2, 7: 1, 9: 3, 12: 1, 14: 1 });
    const big = await shape(p);
    t.ok(!big.compact, 'the album starts with big cards (what existing users know)');
    await p.click('#gridbtn');
    const small = await shape(p);
    t.ok(small.compact, 'the button switches to the compact grid');
    t.ok(small.cols >= 5, 'at least 5 cards per row at 360 px, got ' + small.cols);
    t.ok(small.tileW >= 44, 'compact cards are still at least 44 px wide, got ' + small.tileW);
    t.ok(small.height < big.height / 2, 'the page is much shorter (' + small.height + ' px vs ' + big.height + ' px)');
    t.ok(small.overflow <= 1, 'no sideways scrolling in compact mode');
    t.match(small.btn, /Cartas grandes/, 'the button now offers the big cards');
    await domTap(p, 3); await domMinus(p, 5);
    t.eq(await waitOwned(p, { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 7: 1, 9: 3, 12: 1, 14: 1 }), { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 7: 1, 9: 3, 12: 1, 14: 1 }, 'tap and minus work in the compact grid');
    await p.reload(); await ready(p);
    t.ok((await shape(p)).compact, 'the choice is remembered after reopening');
    t.eq(JSON.parse(await p.evaluate((k) => localStorage.getItem(k), PREFS)).grid, 'compact', 'the choice lives in the view preferences, not in the collection');
    await p.click('#gridbtn');
    t.ok(!(await shape(p)).compact, 'the button switches back to big cards');
  },
};
