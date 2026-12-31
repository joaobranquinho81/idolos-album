import { typeAdd, waitOwned, openTool, owned, ui } from './apoio/lib.mjs';

export default {
  title: 'Repor uma cópia: o álbum fica igual à cópia (não soma), mostra as diferenças antes e dá para desfazer',
  async run(t) {
    const p = await t.open();
    await typeAdd(p, '12 5x3');
    await waitOwned(p, { 12: 1, 5: 3 });
    const copy = 'Ídolos 2026-27 · cópia: 12x11 77';
    await openTool(p, 'history');
    await p.fill('#rsttext', copy);
    await p.click('#rstcheck');
    const plan = (await p.textContent('#rstout')).replace(/\s+/g, ' ');
    t.match(plan, /Agora: 4 cartas \(2 diferentes\)\. Depois de repor: 12 cartas \(2 diferentes\)/, 'the differences are shown before anything changes');
    t.match(plan, /Juntar 11:/, 'what will be added is listed');
    t.match(plan, /Tirar 3:/, 'what will be taken off is listed');
    t.eq(await owned(p), { 12: 1, 5: 3 }, 'nothing changes before confirming');
    await p.click('#rstgo');
    t.eq(await waitOwned(p, { 12: 11, 77: 1 }), { 12: 11, 77: 1 }, 'after confirming, the album equals the copy exactly');
    // Pasting a copy in the numbers box must not add on top of the album.
    await typeAdd(p, copy);
    await p.waitForTimeout(400);
    t.eq(await owned(p), { 12: 11, 77: 1 }, 'a copy pasted in the numbers box is not added on top of the album');
    t.match((await ui(p)).live + ' ' + (await p.textContent('#rstout')), /cópia de segurança|já está igual/i, 'the person is sent to Repor uma cópia instead');
    // The restore is one history entry that can be undone.
    await p.locator('#log [data-undo]').first().click();
    t.eq(await waitOwned(p, { 12: 1, 5: 3 }), { 12: 1, 5: 3 }, 'undoing the restore brings the album back');
  },
};
