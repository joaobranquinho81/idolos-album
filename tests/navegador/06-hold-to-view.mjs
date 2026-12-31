import { hold, tap, moves, waitOwned } from './apoio/lib.mjs';

export default {
  title: 'Manter premido abre a carta sem a juntar; um toque curto junta',
  async run(t) {
    const p = await t.open();
    for (const code of ['40', '43', 'S2']) {
      await hold(p, code);
      const open = await p.evaluate(() => !document.getElementById('viewer').hidden);
      t.ok(open, 'holding card ' + code + ' opens its window');
      if (open) {
        t.match(await p.textContent('#vcap'), new RegExp('Carta ' + code + ' · não tens'), 'the window names card ' + code + ' and says it is missing');
        await p.click('#vclose');
      }
    }
    await p.waitForTimeout(1300);
    t.eq(await moves(p), [], 'holding never adds a card');
    await tap(p, '41');
    t.eq(await waitOwned(p, { 41: 1 }), { 41: 1 }, 'a short tap right after closing the window adds the card');
  },
};
