import { domTap, waitOwned, ui, openTool, owned } from './apoio/lib.mjs';

export default {
  title: 'Dois separadores no mesmo telemóvel não apagam o trabalho um do outro',
  async run(t) {
    const a = await t.open();
    const b = await t.open({ context: a.context() });
    await domTap(a, 20);
    t.eq(await waitOwned(a, { 20: 1 }), { 20: 1 }, 'tab A saves card 20');
    await domTap(b, 21);
    t.eq(await waitOwned(b, { 20: 1, 21: 1 }), { 20: 1, 21: 1 }, 'tab B saves card 21 and card 20 is still there');
    await a.waitForFunction(() => /^2 de 314$/.test(document.getElementById('count').textContent.replace(/\s+/g, ' ').trim()), null, { timeout: 4000 }).catch(() => {});
    t.match((await ui(a)).count, /^2 de 314$/, 'tab A shows both cards without reloading');
    t.match((await ui(b)).count, /^2 de 314$/, 'tab B shows both cards');
    // Undo in A the move made in A; B keeps its own card.
    await openTool(a, 'history');
    const undo = a.locator('#log li', { hasText: 'Adicionadas 20' }).locator('[data-undo]').first();
    await undo.click();
    t.eq(await waitOwned(a, { 21: 1 }), { 21: 1 }, 'undoing in A removes only the move made in A');
    await domTap(b, 22);
    t.eq(await waitOwned(b, { 21: 1, 22: 1 }), { 21: 1, 22: 1 }, 'a later save in B does not bring the undone move back');
    const c = await t.open({ context: a.context() });
    t.match((await ui(c)).count, /^2 de 314$/, 'a new tab shows the same album');
    t.eq(await owned(c), { 21: 1, 22: 1 }, 'saved album is the same from the new tab');
  },
};
