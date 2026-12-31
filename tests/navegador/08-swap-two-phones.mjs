import { typeAdd, waitOwned, openTool } from './apoio/lib.mjs';

async function doSwap(page) {
  await page.click('#doswap');
  await page.waitForSelector('#swapout .tile');
  t_tiles: for (const tl of await page.$$('#swapout .tile')) await tl.click();
  await page.click('#swapyes');
}

export default {
  title: 'Troca entre dois telemóveis: lista de entrega, recibo por QR lido pelo outro',
  async run(t) {
    const a = await t.open();
    await typeAdd(a, '60x3 61');
    await waitOwned(a, { 60: 3, 61: 1 });
    await openTool(a, 'swapper');
    await a.fill('#dget', '62'); await a.fill('#dgive', '60');
    await a.click('#doswap');
    await a.waitForSelector('#swapout .tile');
    t.ok(await a.$eval('#swapyes', (x) => x.disabled), 'the swap cannot be confirmed before every card is ticked');
    for (const tl of await a.$$('#swapout .tile')) await tl.click();
    t.ok(!(await a.$eval('#swapyes', (x) => x.disabled)), 'it can be confirmed once every card is ticked');
    await a.click('#swapyes');
    t.eq(await waitOwned(a, { 60: 2, 61: 1, 62: 1 }), { 60: 2, 61: 1, 62: 1 }, 'phone A: got 62, gave one 60');
    const msg = await a.inputValue('#rmsg');
    t.match(msg, /Recebes: 60/, 'receipt tells the other person they get 60');
    t.match(msg, /Dás: 62/, 'receipt tells the other person they give 62');
    t.match(msg, /IDOLOS-TROCA/, 'receipt carries the marker');
    await a.waitForSelector('#qr3 svg, #qr3 canvas, #qr3 img');
    const png = await a.locator('#qr3').screenshot();

    const b = await t.open();     // the other phone
    await typeAdd(b, '62 62');
    await waitOwned(b, { 62: 2 });
    await openTool(b, 'swapper');
    await b.setInputFiles('#qrfile', { name: 'recibo.png', mimeType: 'image/png', buffer: png });
    await b.waitForFunction(() => /troca vinda do outro telemóvel|Não encontrei|não foi possível/i.test(document.getElementById('qrstatus').textContent), null, { timeout: 20000 });
    t.match(await b.textContent('#qrstatus'), /troca vinda do outro telemóvel/, 'phone B reads the receipt QR code');
    t.eq([await b.inputValue('#dget'), await b.inputValue('#dgive')], ['60', '62'], 'phone B is offered the mirror swap');
    await doSwap(b);
    t.eq(await waitOwned(b, { 60: 1, 62: 1 }), { 60: 1, 62: 1 }, 'phone B: got 60, gave one 62');

    // Giving a card you do not have is refused.
    const c = await t.open();
    await typeAdd(c, '70');
    await waitOwned(c, { 70: 1 });
    await openTool(c, 'swapper');
    await c.fill('#dget', '71'); await c.fill('#dgive', '200');
    await c.click('#doswap');
    await c.waitForTimeout(200);
    t.match(await c.textContent('#swapout'), /Não tens a 200/, 'a swap giving a card you do not have is refused');
    t.eq(await waitOwned(c, { 70: 1 }, 500), { 70: 1 }, 'and nothing changes');
  },
};
