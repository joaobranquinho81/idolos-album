import { SHARES, typeAdd, waitOwned, domTap, domMinus, openTool, moves } from './apoio/lib.mjs';
export default {
  title: 'Atalho e envio da app: link limpo, botão só quando o telemóvel o oferece; toque duplo no "−" não devolve a carta; quem segue pode copiar a cópia',
  async run(t) {
    const p = await t.open({ width: 360, height: 740 });
    await openTool(p, 'install');
    const href = await p.getAttribute('#appwa', 'href');
    t.ok(decodeURIComponent(href).endsWith(p.url().split('#')[0]) && !/ver=/.test(href), 'the sent link is the plain address (' + decodeURIComponent(href) + ')');
    t.ok(await p.$eval('#installgo', (x) => x.hidden), 'no install button until the phone offers it');
    await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); window.asked = 0; e.prompt = async () => { window.asked++; }; dispatchEvent(e); });
    t.ok(!(await p.$eval('#installgo', (x) => x.hidden)), 'then it appears');
    await p.click('#installgo');
    t.eq(await p.evaluate(() => window.asked), 1, 'and opens the phone\'s own question');
    t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling');
    await typeAdd(p, '7'); await waitOwned(p, { 7: 1 });
    await domMinus(p, '7'); await domTap(p, '7');
    t.eq(await waitOwned(p, {}), {}, 'a double touch on "−" takes the card off and leaves it off');
    await p.waitForTimeout(500); await domTap(p, '7');
    t.eq(await waitOwned(p, { 7: 1 }), { 7: 1 }, 'a later tap adds it as usual');
    if (!SHARES) return;
    const v = await t.open({ hash: '#ver=' + '0'.repeat(24) });
    t.ok(await v.isVisible('#viewcopy'), 'the phone that follows can copy the backup line');
    t.ok(!(await v.isVisible('#appcopy')), 'tools stay hidden while following');
    t.eq(await moves(v), [], 'and nothing is written there');
  },
};
