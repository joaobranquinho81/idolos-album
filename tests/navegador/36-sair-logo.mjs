import { KEY, domTap, ownedOf } from './apoio/lib.mjs';
export default { title: 'Sair logo a seguir a um toque: a carta fica sempre guardada, também sem navigator.locks', async run(t) {
  for (const how of ['recarregar', 'outra página', 'fechar']) for (const wait of [0, 150, 500]) {
    const p = await t.open(); await p.evaluate(() => { try { Object.defineProperty(navigator, 'locks', { value: undefined }); } catch (e) {} }); const q = await p.context().newPage(), site = p.url(); await domTap(p, 7); if (wait) await p.waitForTimeout(wait);
    if (how === 'recarregar') await p.reload(); else if (how === 'fechar') await p.close({ runBeforeUnload: true }); else await p.goto(new URL('robots.txt', site).href);
    await q.waitForTimeout(300); await q.goto(new URL('robots.txt', site).href); t.eq(ownedOf(JSON.parse(await q.evaluate((k) => localStorage.getItem(k), KEY) || '[]')), { 7: 1 }, how + ', ' + wait + ' ms depois'); await q.close();
  }
} };
