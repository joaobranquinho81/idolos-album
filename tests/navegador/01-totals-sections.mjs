import { typeAdd, waitOwned, ui, tile, ALL } from './apoio/lib.mjs';

export default {
  title: 'Totais, repetidas e as 4 secções; a carta normal e a Power são cartas diferentes',
  async run(t) {
    const p = await t.open();
    const first = await ui(p);
    t.eq(first.tiles, ALL, 'the album shows the 314 cards, in album order');
    t.match(first.count, /^0 de 314$/, 'empty album header');
    await typeAdd(p, '1 1 2 F1 S5 BV2 9P 208P AU-1 AU-1');
    const exp = { 1: 2, 2: 1, F1: 1, S5: 1, BV2: 1, '9P': 1, '208P': 1, 'AU-1': 2 };
    t.eq(await waitOwned(p, exp), exp, 'saved quantities');
    const u = await ui(p);
    t.match(u.count, /^8 de 314$/, 'header counts different cards over the whole collection');
    t.match(u.sub, /^10 cartas · 2 repetidas para trocar/, 'line under the header: copies and spares');
    t.eq(u.sections.map((s) => s.split(' ·')[0]), ['2 / 252', '3 / 13', '2 / 36', '1 / 13'], 'each section counts its own different cards');
    t.eq(u.have, ['1', '2', 'F1', 'S5', 'BV2', '9P', '208P', 'AU-1'], 'exactly these cards look owned');
    const one = await tile(p, '1'); t.ok(one.have && one.badge === '×2', 'card 1 shows ×2');
    t.ok(!(await tile(p, '9')).have, 'normal card 9 is not owned when only 9P was added');
    t.ok((await tile(p, '9P')).have, 'Power card 9P is owned');
    t.ok(!(await tile(p, 'AU-2')).have, 'AU-2 is not owned');
  },
};
