import { hold, waitOwned, moves, tile, typeAdd } from './apoio/lib.mjs';

export default {
  title: 'Janela da carta: + e −, a cores quando tens, mensagem quando não há imagem, Escape fecha',
  async run(t) {
    const p = await t.open();
    await hold(p, '33');
    t.ok(await p.evaluate(() => !document.getElementById('viewer').hidden), 'holding card 33 opens the window');
    t.ok(!(await p.evaluate(() => document.getElementById('viewer').classList.contains('front-owned'))), 'a missing card is shown faded');
    t.ok(await p.$eval('#vminus', (x) => x.disabled), 'minus is off at zero');
    await p.click('#vplus');
    t.eq(await waitOwned(p, { 33: 1 }), { 33: 1 }, 'plus adds one copy');
    t.match(await p.textContent('#vcap'), /Carta 33 · tens 1/, 'the window says 1');
    t.ok(await p.evaluate(() => document.getElementById('viewer').classList.contains('front-owned')), 'an owned card is shown in full colour');
    await p.click('#vplus');
    t.eq(await waitOwned(p, { 33: 2 }), { 33: 2 }, 'plus again: two copies');
    await p.click('#vminus'); await p.click('#vminus');
    t.eq(await waitOwned(p, {}), {}, 'two minuses: none left');
    t.ok(await p.$eval('#vminus', (x) => x.disabled), 'minus is off again at zero');
    await p.keyboard.press('Escape');
    t.ok(await p.evaluate(() => document.getElementById('viewer').hidden), 'Escape closes the window');
    t.ok(!(await tile(p, '33')).have, 'the album shows card 33 as missing');
    t.eq((await moves(p)).length, 4, 'each plus and minus is its own history entry');
    // The one card with no picture says so and still works.
    await typeAdd(p, 'AU-9');
    await waitOwned(p, { 'AU-9': 1 });
    await hold(p, 'AU-9');
    t.match(await p.textContent('#vnone'), /^AU-9$/, 'AU-9 has no picture: its number is drawn');
    t.match(await p.textContent('#vcap'), /Carta AU-9 · tens 1/, 'AU-9 still counts');
    await p.click('#vclose');
  },
};
