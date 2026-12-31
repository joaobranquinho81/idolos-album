import { KEY, PREFS, oldAlbumFixture, rawMoves, moves, owned, ui, domTap, waitOwned, ownedOf, canon, ready } from './apoio/lib.mjs';

// The most important test: a phone that already has an album saved by an earlier version opens the new version
// and sees exactly the same album. The album here is made up (101 different cards), in the real saved format.
export default {
  title: 'Álbum já existente (formato das versões anteriores) abre igual: mesmas cartas, nada regravado ao abrir, histórico intacto',
  async run(t) {
    const fx = oldAlbumFixture();
    t.eq([Object.keys(fx.expectOwned).length, Object.values(fx.expectOwned).reduce((a, n) => a + n, 0)], [101, 101], 'fixture sanity: 101 different cards, 101 copies');
    t.eq(ownedOf(fx.moves), fx.expectOwned, 'fixture sanity: the saved list means those 101 cards');
    const p = await t.open({ init: { fn: ([k, v, pk, pv]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); localStorage.setItem(pk, pv); sessionStorage.setItem('seeded', '1'); } }, arg: [KEY, fx.raw, PREFS, JSON.stringify(fx.prefs)] } });
    const u = await ui(p);
    t.match(u.count, /^101 de 314$/, 'header shows the 101 cards');
    t.match(u.sub, /^101 cartas · ainda sem repetidas$/, 'line under the header: 101 copies, no spares');
    const shownHave = await p.evaluate(() => { for (const b of document.querySelectorAll('#sections [data-fold][aria-expanded="false"]')) b.click(); return [...document.querySelectorAll('#sections .slot.have')].map((x) => x.dataset.code); });
    t.eq(shownHave.slice().sort(), Object.keys(fx.expectOwned).sort(), 'exactly the 101 saved cards look owned');
    await p.waitForTimeout(2500);
    t.ok((await rawMoves(p)) === fx.raw, 'opening the new version does not rewrite the saved album (byte for byte the same)');
    const card = fx.missingNumbered[0];
    await domTap(p, card);
    const want = { ...fx.expectOwned, [card]: 1 };
    t.eq(await waitOwned(p, want), want, 'a new tap adds one card to the 101');
    const after = await moves(p);
    t.eq(after.length, fx.moves.length + 1, 'the history has the old entries plus one');
    t.ok(canon(after.slice(0, fx.moves.length)) === canon(fx.moves), 'every old entry is still there, unchanged and in the same order');
    await p.reload(); await ready(p);
    t.match((await ui(p)).count, /^102 de 314$/, 'after reopening: 102');
    t.eq(await owned(p), want, 'after reopening: the same 102 cards');
  },
};
