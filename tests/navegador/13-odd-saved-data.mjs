import { KEY, domTap, rawMoves, ui, waitOwned, moves } from './apoio/lib.mjs';

const seed = (v) => ({ fn: ([k, val]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, val); sessionStorage.setItem('seeded', '1'); } }, arg: [KEY, v] });

export default {
  title: 'Dados guardados com forma estranha: o que não é uma lista não é gravado por cima; lixo dentro da lista não parte a página',
  async run(t) {
    // 1. Valid JSON that is not a list: treat it like damaged data, never overwrite it.
    for (const odd of ['{"a":1}', '"texto"', '42', 'null']) {
      const p = await t.open({ init: seed(odd) });
      await domTap(p, 7);
      await p.waitForTimeout(1500);
      t.eq(await rawMoves(p), odd, 'saved value ' + odd + ' is left as it was');
      if (odd !== 'null') t.match((await ui(p)).live, /danificados/, 'saved value ' + odd + ': the message says the data is damaged');
    }
    // 2. A list with junk entries and odd numbers: the good entries count, the page works, saving still works.
    const list = [null, 7, 'x', { id: 'a1', type: 'taps', add: { 5: 1, 6: '2', 999: 1, 8: -3, 9: 1.5 }, remove: {}, at: '2026-12-29T10:00:00.000Z', undone: false },
      { id: 'a2', type: 'typed', add: { 10: 2 }, at: '2026-12-29T11:00:00.000Z', undone: false }, { id: 'a3' }, { id: 'a4', add: null, remove: 5, undone: false }];
    const p = await t.open({ init: seed(JSON.stringify(list)) });
    const u = await ui(p);
    t.ok(u.have.includes('5') && u.have.includes('10'), 'good entries are shown (5 and 10 owned)');
    t.ok(!u.have.includes('8'), 'a negative quantity does not make a card owned');
    t.match(u.count, /^\d+ de 314$/, 'the header is a normal count, got "' + u.count + '"');
    t.ok(!/NaN|undefined/.test(u.count + u.sub), 'no NaN or undefined on screen');
    await domTap(p, 20);
    const after = await waitOwned(p, { ...(await waitOwned(p, {}, 1)), 20: 1 }, 3000);
    t.ok(after['20'] === 1, 'a new tap is saved next to the old entries');
    const saved = await moves(p);
    for (const id of ['a1', 'a2']) t.ok(saved.some((m) => m && m.id === id), 'old entry ' + id + ' is still in the saved list');
  },
};
