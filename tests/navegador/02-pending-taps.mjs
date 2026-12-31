import { domTap, domMinus, moves, waitOwned, ready, tile, negatives } from './apoio/lib.mjs';

export default {
  title: 'Toques ainda por gravar: tocar e tirar logo, vários toques, recarregar antes de gravar',
  async run(t) {
    const p = await t.open();
    await domTap(p, 5); await domMinus(p, 5);
    await p.waitForTimeout(1500);
    t.eq(await moves(p), [], 'tap then minus straight away saves nothing');
    t.ok(!(await tile(p, '5')).have, 'card 5 looks missing again');
    await domTap(p, 6, 6); await domMinus(p, 6);
    t.eq(await waitOwned(p, { 6: 1 }), { 6: 1 }, 'two taps and one minus save one copy');
    await domTap(p, 7);
    await p.reload(); await ready(p);
    t.eq(await waitOwned(p, { 6: 1, 7: 1 }), { 6: 1, 7: 1 }, 'a tap made just before reloading the page is saved');
    t.eq(negatives(await moves(p)), [], 'no card has a negative total in the saved list');
  },
};
