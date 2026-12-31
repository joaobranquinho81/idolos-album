import { waitOwned } from './apoio/lib.mjs';
export default {
  title: 'Toques seguidos no canto onde aparece o "−": contam como juntar; passado um momento, ou noutro sítio, o "−" tira',
  async run(t) {
    for (const compact of [false, true]) {
      const p = await t.open({ width: 360, height: 740, touch: true }), k = compact ? 'compact' : 'four per row';
      if (compact) { await p.click('#gridbtn'); await p.waitForTimeout(400); }
      const spot = (c, x, y) => p.evaluate(([c, x, y]) => { const s = document.querySelector('#sections .slot[data-code="' + c + '"]'); s.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = s.getBoundingClientRect(); return [r.left + x, r.top + y]; }, [c, x, y]);
      const tap = async (q, ms) => { await p.touchscreen.tap(q[0], q[1]); await p.waitForTimeout(ms); };
      let q = await spot('18', 12, 12);
      await tap(q, 350); await tap(q, 350); await tap(q, 350);
      t.eq(await waitOwned(p, { 18: 3 }, 3000), { 18: 3 }, k + ': three quick taps on the corner give ×3');
      await p.waitForTimeout(1200); await tap(await spot('18', 12, 12), 300);
      t.eq(await waitOwned(p, { 18: 2 }, 3000), { 18: 2 }, k + ': after a pause the same spot is "−"');
      await tap(await spot('20', 40, 55), 300); await tap(await spot('20', 10, 10), 300);
      t.eq(await waitOwned(p, { 18: 2 }, 3000), { 18: 2 }, k + ': a wrong tap in the middle is put right at once with "−"');
    }
  },
};
