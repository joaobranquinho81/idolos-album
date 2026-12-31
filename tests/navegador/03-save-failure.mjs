import { KEY, domTap, moves, waitOwned, ready, ui, typeAdd } from './apoio/lib.mjs';

// Makes the next `n` writes of the collection fail, as a phone with no space left would.
const failNext = (page, n) => page.evaluate(([k, times]) => {
  if (!window.__origSet) window.__origSet = Storage.prototype.setItem;
  let left = times;
  Storage.prototype.setItem = function (key, v) { if (key === k && left > 0) { left--; throw new DOMException('no space', 'QuotaExceededError'); } return window.__origSet.call(this, key, v); };
}, [KEY, n]);

export default {
  title: 'Uma gravação que falha não fica a contar a dobrar (toques e caixa de números)',
  async run(t) {
    const p = await t.open();
    await failNext(p, 1);
    await domTap(p, 10);
    await p.waitForTimeout(1400);
    t.match((await ui(p)).live, /Não ficou guardado/, 'the person is told the save failed');
    t.eq(await moves(p), [], 'nothing is saved after the failed write');
    await domTap(p, 11);
    t.eq(await waitOwned(p, { 10: 1, 11: 1 }), { 10: 1, 11: 1 }, 'after the failure each card is saved once');
    await p.reload(); await ready(p);
    t.eq(await waitOwned(p, { 10: 1, 11: 1 }), { 10: 1, 11: 1 }, 'and it stays that way after reopening');

    const q = await t.open();
    await failNext(q, 1);
    await typeAdd(q, '12');
    await q.waitForTimeout(300);
    t.match((await ui(q)).live, /Não ficou guardado/, 'typed numbers: the person is told the save failed');
    t.eq(await moves(q), [], 'typed numbers: nothing saved after the failed write');
    await typeAdd(q, '12');
    t.eq(await waitOwned(q, { 12: 1 }), { 12: 1 }, 'typed numbers: trying again saves the card once');
    await q.reload(); await ready(q);
    t.eq(await waitOwned(q, { 12: 1 }), { 12: 1 }, 'typed numbers: still once after reopening');
  },
};
