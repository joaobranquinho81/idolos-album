import { typeAdd, waitOwned, ui } from './apoio/lib.mjs';
export default {
  title: 'Quatro cartas por linha no telemóvel: nomes inteiros, nada fora do ecrã, o "−" não rouba o toque da carta ao lado',
  async run(t) {
    for (const w of [360, 393, 412]) {
      const p = await t.open({ width: w, height: 800 });
      const m = await p.evaluate(() => {
        const s = [...document.querySelectorAll('#sections .slot.front-card')].filter((x) => x.offsetParent), y = s[0].getBoundingClientRect().top;
        const cut = [...document.querySelectorAll('#sections .front-player')].filter((n) => {
          if (!n.offsetParent) return false; if (n.scrollWidth > n.clientWidth + 1) return true;
          const node = n.firstChild; if (!node) return false;                     // a word broken over two lines has more than one box
          return [...node.data.matchAll(/[^\s-]+/g)].some((k) => { const r = document.createRange(); r.setStart(node, k.index); r.setEnd(node, k.index + k[0].length); return new Set([...r.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top))).size > 1; });
        }).map((n) => n.textContent);
        return { row: s.filter((x) => Math.abs(x.getBoundingClientRect().top - y) < 2).length, over: document.documentElement.scrollWidth - innerWidth, cut };
      });
      t.eq(m.row, 4, w + ' px: four cards in a row');
      t.eq(m.over, 0, w + ' px: no sideways scrolling');
      t.eq(m.cut, [], w + ' px: no name is cut or has a word split');
    }
    const p = await t.open({ width: 360, height: 800, touch: true });
    await typeAdd(p, '1 2 5 6'); await waitOwned(p, { 1: 1, 2: 1, 5: 1, 6: 1 }); await p.waitForTimeout(4200);
    // Finger points: middle of "−" on card 2; the right edge of card 1 beside it; the bottom edge of card 2 above card 6.
    const at = (c, fx, fy, dx = 0, dy = 0) => p.evaluate(([c, fx, fy, dx, dy]) => { const s = document.querySelector('#sections [data-code="' + c + '"].slot') || [...document.querySelectorAll('#sections .slot')].find((x) => x.querySelector('.front-code').textContent.trim() === c); s.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = s.getBoundingClientRect(); return [r.left + r.width * fx + dx, r.top + r.height * fy + dy]; }, [c, fx, fy, dx, dy]);
    const touch = async (q) => { await p.touchscreen.tap(q[0], q[1]); await p.waitForTimeout(700); };
    await touch(await at('1', 1, 0, -4, 14));
    t.eq(await waitOwned(p, { 1: 2, 2: 1, 5: 1, 6: 1 }), { 1: 2, 2: 1, 5: 1, 6: 1 }, 'the right edge of card 1 adds card 1 (not "−" of card 2)');
    await touch(await at('2', 0.4, 1, 0, -4));
    t.eq(await waitOwned(p, { 1: 2, 2: 2, 5: 1, 6: 1 }), { 1: 2, 2: 2, 5: 1, 6: 1 }, 'the bottom edge of card 2 adds card 2');
    await touch(await at('6', 0, 0, 8, 8));
    t.eq(await waitOwned(p, { 1: 2, 2: 2, 5: 1 }), { 1: 2, 2: 2, 5: 1 }, 'the "−" takes card 6 off');
  },
};
