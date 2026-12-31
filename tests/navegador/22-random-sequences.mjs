import { rng, moves, ownedOf, negatives, canon, ui } from './apoio/lib.mjs';

// Random sequences of the everyday actions, compared with a simple model of what a person expects:
// tap = one more; minus = one less (never below zero); the card window + and − the same; typing adds.
// Time is controlled (page clock), so some actions land before the 0.9 s save and some after, the same way on every run.
// "Bursts" put several actions on the same card inside the 0.9 s window on purpose.
const CARDS = ['3', '9P', 'S2'];

async function play(t, seed, steps) {
  const rand = rng(seed);
  const p = await t.open({ clock: true });
  const model = {}; const trace = [];
  const dec = (c) => { if (model[c] > 0) { model[c]--; if (!model[c]) delete model[c]; return true; } return false; };
  const fail = (i, msg) => { t.ok(false, 'seed ' + seed + ' step ' + i + ': ' + msg + '\n      last actions: ' + trace.slice(-10).join(', ')); return false; };
  const sel = (c) => '#sections .slot[data-code="' + c + '"]';
  async function act(i, kind, c) {
    if (kind === 'tap') { await p.evaluate((s) => document.querySelector(s).click(), sel(c)); model[c] = (model[c] || 0) + 1; trace.push('tap ' + c); return true; }
    if (kind === 'minus') {
      const had = await p.evaluate((s) => { const m = document.querySelector(s + ' .minus'); if (m) m.click(); return !!m; }, sel(c));
      const exp = dec(c); trace.push('minus ' + c + (had ? '' : ' (no button)'));
      return had === exp || fail(i, 'the − on card ' + c + (had ? ' is shown but the card should be at zero' : ' is missing but the card should be owned'));
    }
    if (kind === 'type') { await p.fill('#quickadd', c); await p.press('#quickadd', 'Enter'); model[c] = (model[c] || 0) + 1; trace.push('type ' + c); return true; }
    // card window
    await p.evaluate((code) => openViewer(code, document.querySelector('#sections .slot[data-code="' + CSS.escape(code) + '"]')), c);
    let ok = true;
    if (kind === 'window+') { await p.click('#vplus'); model[c] = (model[c] || 0) + 1; trace.push('window+ ' + c); }
    else {
      const off = await p.$eval('#vminus', (x) => x.disabled);
      if (!off) await p.click('#vminus');
      const exp = dec(c); trace.push('window− ' + c + (off ? ' (off)' : ''));
      if (off === exp) ok = fail(i, 'the − in the card window of ' + c + (off ? ' is off but the card should be owned' : ' is on but the card should be at zero'));
    }
    await p.clock.runFor(30);
    await p.click('#vclose');
    return ok;
  }
  for (let i = 0; i < steps; i++) {
    const c = CARDS[Math.floor(rand() * CARDS.length)]; const r = rand();
    if (r < 0.15) {            // burst on one card inside the save window
      if (!(await act(i, 'tap', c))) return;
      const n = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < n; k++) { await p.clock.runFor(20); if (!(await act(i, ['window−', 'window−', 'window+', 'minus', 'tap'][Math.floor(rand() * 5)], c))) return; }
    } else if (!(await act(i, r < 0.5 ? 'tap' : r < 0.68 ? 'minus' : r < 0.8 ? 'window−' : r < 0.9 ? 'window+' : 'type', c))) return;
    await p.clock.runFor([20, 40, 80, 150, 300, 600, 1000, 2500][Math.floor(rand() * 8)]);
  }
  await p.clock.runFor(5000);
  const list = await moves(p);
  if (!t.eq(ownedOf(list), model, 'seed ' + seed + ': what is saved equals what the actions add up to\n      last actions: ' + trace.slice(-10).join(', '))) return;
  t.eq(negatives(list), [], 'seed ' + seed + ': no hidden negative totals');
  const shown = (await ui(p)).have.slice().sort();
  t.ok(canon(shown) === canon(Object.keys(model).sort()), 'seed ' + seed + ': the album shows as owned exactly the cards that are saved');
}

export default {
  title: 'Sequências aleatórias de toques, −, janela da carta e números: o que fica gravado bate certo com o esperado',
  slow: true,
  async run(t) {
    for (const seed of [1, 2, 3, 4, 5, 6]) await play(t, seed, 70);
  },
};
