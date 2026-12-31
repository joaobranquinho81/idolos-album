import { domTap, moves, waitOwned, tally, negatives, tile } from './apoio/lib.mjs';

// The card window is opened here by calling the page's own openViewer(), so that the minus lands while the tap
// is still waiting to be saved (the 0.9 s window). With a finger this happens when several cards are tapped and
// one of them is then held and "−" is pressed quickly.
export default {
  title: 'Toque por gravar seguido de "−" na janela da carta: sem totais negativos escondidos, e juntar depois funciona',
  async run(t) {
    const p = await t.open();
    await domTap(p, 70);
    await p.evaluate(() => openViewer('70', document.querySelector('#sections .slot[data-code="70"]')));
    t.match(await p.textContent('#vcap'), /Carta 70 · tens 1/, 'the window shows the tapped copy');
    await p.click('#vminus');
    await p.waitForTimeout(150);
    t.match(await p.textContent('#vcap'), /Carta 70 · não tens/, 'after one minus the window says the card is gone');
    const stillEnabled = await p.$eval('#vminus', (x) => !x.disabled);
    t.ok(!stillEnabled, 'minus cannot be pressed again at zero');
    if (stillEnabled) await p.click('#vminus');
    await p.click('#vclose');
    await p.waitForTimeout(1500);
    const list = await moves(p);
    t.eq(negatives(list), [], 'no hidden negative total in the saved list');
    t.eq(tally(list)['70'] || 0, 0, 'card 70 nets to zero');
    t.ok(!(await tile(p, '70')).have, 'card 70 looks missing');
    await domTap(p, 70);
    t.eq(await waitOwned(p, { 70: 1 }), { 70: 1 }, 'adding card 70 later gives exactly one copy');
    await p.waitForTimeout(600);
    t.ok((await tile(p, '70')).have, 'and it stays owned on screen');
  },
};
