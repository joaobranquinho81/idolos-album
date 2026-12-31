import { KEY, domTap, typeAdd, waitOwned, openTool, ui, moves } from './apoio/lib.mjs';

const refresh = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

export default {
  sharing: true,
  title: 'Ligar a outro telemóvel: o outro vê a coleção atualizada, não a pode mudar, e parar de partilhar esvazia o link',
  async run(t) {
    const site = await t.site();
    const owner = await t.open();
    await typeAdd(owner, '5 5 12');
    await waitOwned(owner, { 5: 2, 12: 1 });
    await openTool(owner, 'share');
    await owner.click('#sharebtn');
    await owner.waitForSelector('#sharelink');
    const link = await owner.inputValue('#sharelink');
    t.match(link, /#ver=[a-f0-9]{24}$/, 'the link carries only the read-only id');
    const key = await owner.evaluate((k) => localStorage.getItem(k + '-share'), KEY);
    t.ok(key && !link.includes(key), 'the secret key stays on the owner phone and is not in the link');
    t.eq([...site.db.albums.values()].map((r) => JSON.parse(r.data)), [{ 5: 2, 12: 1 }], 'the shared copy holds card numbers and quantities only');

    const mum = await t.open({ hash: '#ver=' + link.split('#ver=')[1] });
    await mum.waitForFunction(() => /^2 de 314$/.test(document.getElementById('count').textContent.replace(/\s+/g, ' ').trim()), null, { timeout: 6000 }).catch(() => {});
    const m1 = await ui(mum);
    t.match(m1.count, /^2 de 314$/, 'the other phone sees the collection');
    t.match(m1.updated, /só para ver/, 'and is told it is view-only');
    await domTap(mum, 7);
    await mum.waitForTimeout(1300);
    t.eq(await moves(mum), [], 'taps on the other phone change nothing on that phone');
    t.eq([...site.db.albums.values()].map((r) => JSON.parse(r.data)), [{ 5: 2, 12: 1 }], 'nor in the shared copy');

    await domTap(owner, 40);
    await waitOwned(owner, { 5: 2, 12: 1, 40: 1 });
    const end = Date.now() + 6000;
    while (Date.now() < end && !JSON.parse([...site.db.albums.values()][0].data)['40']) await owner.waitForTimeout(150);
    await refresh(mum);
    await mum.waitForFunction(() => /^3 de 314$/.test(document.getElementById('count').textContent.replace(/\s+/g, ' ').trim()), null, { timeout: 6000 }).catch(() => {});
    t.match((await ui(mum)).count, /^3 de 314$/, 'a new card on the owner phone reaches the other phone');

    await mum.fill('#viewname', 'Coleção do filho');
    await mum.click('#viewback');
    await mum.waitForSelector('#follows button');
    t.match(await mum.textContent('#follows'), /Coleção do filho/, 'the other phone keeps a shortcut with the name it chose');
    t.match((await ui(mum)).count, /^0 de 314$/, 'and its own album is separate (empty)');

    await openTool(owner, 'share');
    await owner.click('#sharestop');
    const end2 = Date.now() + 5000;
    while (Date.now() < end2 && [...site.db.albums.values()][0].data !== '{}') await owner.waitForTimeout(150);
    t.eq([...site.db.albums.values()].map((r) => r.data), ['null'], 'stopping the sharing empties the shared copy');
    t.eq(await owner.evaluate((k) => localStorage.getItem(k + '-share'), KEY), null, 'and forgets the key on the owner phone');
    t.eq(Object.keys(await waitOwned(owner, { 5: 2, 12: 1, 40: 1 })).length, 3, 'the owner album itself is untouched');
  },
};
