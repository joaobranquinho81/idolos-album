import { typeAdd, waitOwned } from './apoio/lib.mjs';

const measure = (page) => page.evaluate(() => {
  const box = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
  const vis = (b) => b && b.w > 0 && b.h > 0;
  const hit = (a, b) => a && b && !(a.r <= b.x || b.r <= a.x || a.b <= b.y || b.b <= a.y);
  const o = { overflow: document.documentElement.scrollWidth - innerWidth, tileW: Math.round(document.querySelector('#sections .slot').getBoundingClientRect().width) };
  const q = box('#quickadd'), go = box('#quickgo'), grid = box('#gridbtn'), swap = box('.dock a[href="#swapper"]');
  o.controlsVisible = [q, go, grid, swap].every(vis);
  o.overlap = hit(q, go) || hit(grid, swap);
  o.smallTargets = [...document.querySelectorAll('.dock a, #quickgo, #gridbtn')].filter((e) => { const r = e.getBoundingClientRect(); return r.height < 40 || r.width < 40; }).map((e) => e.id || e.textContent.trim());
  return o;
});

export default {
  title: 'Ecrãs pequenos (320, 360 e 412 px): sem deslizar para o lado, controlos visíveis e sem sobreposição',
  async run(t) {
    for (const [w, h] of [[320, 640], [360, 740], [412, 915]]) {
      const p = await t.open({ width: w, height: h });
      await typeAdd(p, '1 2 5x2');
      await waitOwned(p, { 1: 1, 2: 1, 5: 2 });
      for (const mode of ['big', 'compact']) {
        if (mode === 'compact') await p.click('#gridbtn');
        const m = await measure(p);
        t.ok(m.overflow <= 1, w + ' px, ' + mode + ': no sideways scrolling (overflow ' + m.overflow + ')');
        t.ok(m.controlsVisible, w + ' px, ' + mode + ': the numbers box, Juntar, the grid button and Trocar are visible');
        t.ok(!m.overlap, w + ' px, ' + mode + ': controls do not overlap');
        t.eq(m.smallTargets, [], w + ' px, ' + mode + ': main buttons are at least 40 px');
        t.ok(m.tileW >= 44, w + ' px, ' + mode + ': cards are at least 44 px wide (got ' + m.tileW + ')');
      }
    }
  },
};
