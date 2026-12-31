import { waitOwned, domTap, typeAdd } from './apoio/lib.mjs';
export default {
  title: 'As cartas não se mexem debaixo do dedo quando aparece a primeira repetida, quando ela sai ou quando o total cresce',
  async run(t) {
    for (const [w, h] of [[320, 640], [360, 740], [412, 915], [1280, 800]]) {
      const p = await t.open({ width: w, height: h });
      const top = () => p.$eval('.slot[data-code="1"]', (x) => Math.round(x.getBoundingClientRect().top + scrollY));
      const at = [await top()];
      await domTap(p, 1); await waitOwned(p, { 1: 1 }); await p.waitForTimeout(150); at.push(await top());
      await domTap(p, 1); await waitOwned(p, { 1: 2 }); await p.waitForTimeout(150); at.push(await top());
      await p.click('.slot[data-code="1"] .minus'); await waitOwned(p, { 1: 1 }); await p.waitForTimeout(150); at.push(await top());
      await typeAdd(p, '2-9'); await p.waitForTimeout(700); at.push(await top());
      await typeAdd(p, '10-120 1x4'); await p.waitForTimeout(700); at.push(await top());
      t.ok((await p.textContent('#count')).startsWith('120 '), w + ' px: test set-up, 120 different cards');
      t.eq(at, at.map(() => at[0]), w + ' px: card 1 stays where it is (nothing, one, two, one again, nine, 120 cards)');
    }
  },
};
