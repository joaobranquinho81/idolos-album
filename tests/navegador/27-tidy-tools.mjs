import { SHARES, typeAdd, waitOwned, domTap } from './apoio/lib.mjs';
export default {
  title: 'Ferramentas arrumadas: só 3 linhas, e tudo o que saiu da lista continua a um toque de distância',
  async run(t) {
    for (const w of [320, 360, 412]) {
      const p = await t.open({ width: w, height: 800 });
      const list = () => p.$$eval('#toolgrid > *', (l) => l.filter((x) => x.offsetHeight > 0).map((x) => x.id));
      t.eq(await list(), [...(SHARES ? ['share'] : []), 'history', 'install'], w + ' px: three lines');
      t.eq(await p.$$eval('#gridbtn', (l) => l.map((x) => { const r = document.createRange(); r.selectNodeContents(x); return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size; })), [1], w + ' px: the grid button on one line of text');
      t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ' px: no sideways scrolling');
      for (const grid of [1, 2]) { t.ok(await p.$$eval('#gridbtn', (l) => l.every((x) => { const r = document.createRange(); r.selectNodeContents(x); const a = r.getBoundingClientRect(), b = x.getBoundingClientRect(); return a.left >= b.left + 6 && a.right <= b.right - 6; })), w + ' px: the words fit inside the button'); await p.click('#gridbtn'); await p.waitForTimeout(200); }
      t.eq(await p.$$eval('button,a', (l) => l.filter((x) => x.offsetHeight > 0 && /troca/i.test(x.textContent) && !x.closest('#subline')).map((x) => x.textContent.trim())), ['Trocar'], w + ' px: one single way into swapping');
      await p.evaluate(() => scrollTo({ top: 2000, behavior: 'instant' })); await p.waitForTimeout(150);
      const bar = await p.$eval('#tapbar', (x) => { const r = x.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; }); t.ok(bar[0] === 0 && bar[1] <= 60, w + ' px: while scrolling, the bar on top is one line (' + bar + ')');
      await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      const foot = await p.$eval('footer', (f) => f.offsetHeight); t.ok(foot <= 90, w + ' px: short footer (' + foot + ' px)');
      await p.click('.dock a[href="#add"]'); t.ok(await p.isVisible('#addtype'), 'Adicionar opens its panel'); await p.click('#add > summary'); t.eq(await list(), [...(SHARES ? ['share'] : []), 'history', 'install'], 'closed, it leaves the list again');
      await p.click('.dock a[href="#needit"]'); t.ok(await p.isVisible('#q'), 'Preciso? opens its panel'); await p.click('#needit > summary');
      await p.click('.dock a[href="#swapper"]'); t.ok(await p.isVisible('#swapmode'), 'Trocar opens the swap mode');
      t.eq((await p.textContent('#swapgo')).trim(), 'Código QR ou lista', 'with nothing chosen, the button leads to the QR code');
      await p.click('#swapgo'); t.ok(await p.isVisible('label[for=qrfile]') && await p.isVisible('#showmine'), 'where the codes are read and shown');
      await p.click('#mylist > summary'); t.ok(await p.isVisible('#swap') && await p.isVisible('#wa'), 'and the own list is there too');
      t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ' px: no sideways scrolling with it open');
      await p.click('footer summary'); t.ok(await p.isVisible('#privacy'), 'privacy opens from the footer');
    }
    const p = await t.open({ width: 360, height: 800 }); await typeAdd(p, '5x2'); await waitOwned(p, { 5: 2 });
    await p.click('.dock a[href="#swapper"]'); await domTap(p, 5); t.eq((await p.textContent('#swapgo')).trim(), 'Ver a troca', 'with a card chosen it says so');
  },
};
