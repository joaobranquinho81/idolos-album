import { typeAdd, domTap, waitOwned, ready, ui, openTool, moves, negatives } from './apoio/lib.mjs';

export default {
  title: 'Desfazer no Histórico e reabrir a página',
  async run(t) {
    const p = await t.open();
    await typeAdd(p, '30 31 31');
    t.eq(await waitOwned(p, { 30: 1, 31: 2 }), { 30: 1, 31: 2 }, 'typed cards saved');
    await domTap(p, 32);
    t.eq(await waitOwned(p, { 30: 1, 31: 2, 32: 1 }), { 30: 1, 31: 2, 32: 1 }, 'tapped card saved');
    await openTool(p, 'history');
    await p.locator('#log [data-undo]').first().click();   // newest entry first: the tap on 32
    t.eq(await waitOwned(p, { 30: 1, 31: 2 }), { 30: 1, 31: 2 }, 'undo removes only the newest entry');
    const list = await moves(p);
    t.eq(list.length, 2, 'undo keeps the entry in the history (marked undone), it does not erase it');
    t.ok(list.some((m) => m.undone === true), 'the undone entry is marked');
    await p.reload(); await ready(p);
    t.eq(await waitOwned(p, { 30: 1, 31: 2 }), { 30: 1, 31: 2 }, 'same album after reopening');
    t.match((await ui(p)).count, /^2 de 314$/, 'header after reopening');
    t.eq(negatives(await moves(p)), [], 'no negative totals');
  },
};
