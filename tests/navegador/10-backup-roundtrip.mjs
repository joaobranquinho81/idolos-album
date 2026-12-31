import { typeAdd, waitOwned, openTool, owned, ALL, rng } from './apoio/lib.mjs';

export default {
  title: 'Cópia de segurança de ida e volta: coleção grande reposta num telemóvel vazio e num com outras cartas',
  slow: true,
  async run(t) {
    const rand = rng(7);
    const want = {};
    for (const c of ALL) if (rand() < 0.27) want[c] = rand() < 0.15 ? 2 + Math.floor(rand() * 12) : 1;
    const items = Object.entries(want).map(([c, n]) => (n > 1 ? c + 'x' + n : c));
    t.note(Object.keys(want).length + ' different cards, ' + Object.values(want).reduce((a, n) => a + n, 0) + ' copies, highest ×' + Math.max(...Object.values(want)));
    const a = await t.open();
    for (let i = 0; i < items.length; i += 25) { await typeAdd(a, items.slice(i, i + 25).join(' ')); await a.waitForTimeout(120); }
    t.eq(await waitOwned(a, want), want, 'the album was built as intended');
    await openTool(a, 'history');
    const line = await a.inputValue('#bktext');
    t.match(line, /cópia:/, 'the backup line is offered in Histórico');
    for (const [label, pre] of [['empty phone', ''], ['phone with other cards', '1 2 3 S1 AU-2x2 100x5']]) {
      const p = await t.open();
      if (pre) { await typeAdd(p, pre); await p.waitForTimeout(300); }
      await openTool(p, 'history');
      await p.fill('#rsttext', line); await p.click('#rstcheck'); await p.click('#rstgo');
      t.eq(await waitOwned(p, want), want, label + ': the restored album equals the original exactly');
      await p.fill('#rsttext', line); await p.click('#rstcheck');
      t.match(await p.textContent('#rstout'), /já está igual/, label + ': restoring the same copy again changes nothing');
      t.eq(await owned(p), want, label + ': still exactly the original');
    }
  },
};
