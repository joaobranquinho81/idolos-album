import { tap, typeAdd, waitOwned, moves } from './apoio/lib.mjs';
// The phone's Back button closes what is open, one thing at a time, and the page does not jump while it opens.
const open = (p) => p.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.id).concat(document.getElementById('swapmode').hidden ? [] : 'trocar', document.getElementById('viewer').hidden ? [] : 'carta'));
const back = async (p) => { await p.evaluate(() => history.back()); await p.waitForTimeout(250); };
const swap = (p) => p.evaluate(() => [...document.querySelectorAll('a')].find((a) => a.getAttribute('href') === '#swapper').click());

export default { title: 'Botão Voltar do telemóvel: fecha o que está aberto sem sair da app; a página não salta ao abrir', async run(t) {
  const p = await t.open({ width: 390, path: 'robots.txt', noReady: true }), home = (await t.site()).url; p.setDefaultTimeout(8000);        // a page to go back to
  await p.goto(home); await p.waitForSelector('#sections .slot'); await typeAdd(p, '1 2x3'); await waitOwned(p, { 1: 1, 2: 3 }); const kept = JSON.stringify(await moves(p));
  for (const [button, id] of [['#colbtn', 'cols'], ['#library-open', 'library'], ['#community-open', 'community'], ['#finish-open', 'finish-plan']]) {
    await p.click(button); await p.waitForFunction((d) => document.getElementById(d).open, id); await p.waitForTimeout(100);
    await back(p); t.eq([p.url(), await open(p)], [home, []], id + ': Voltar fecha a janela e fica na app');
  }
  await swap(p); await p.waitForTimeout(150); t.eq(await open(p), ['trocar'], 'modo Trocar aberto');
  /* what a search by name offers; the public copy has no names */ await p.evaluate(() => { const b = document.createElement('button'); b.dataset.see = '2'; document.getElementById('qout').append(b); b.click(); }); await p.waitForTimeout(200); t.eq(await open(p), ['trocar', 'carta'], 'uma carta aberta durante a troca');
  await back(p); t.eq(await open(p), ['trocar'], 'o primeiro Voltar fecha só a carta');
  await back(p); t.eq([p.url(), await open(p)], [home, []], 'o segundo sai da troca, não da app');

  // One window that leads to another is still one Back, and closing with the button leaves no empty Back behind.
  await p.click('#colbtn'); await p.click('#library-from-cols'); await p.waitForFunction(() => document.getElementById('library').open); await p.waitForTimeout(300); t.eq(await open(p), ['library'], 'dos álbuns para a biblioteca');
  await back(p); t.eq([p.url(), await open(p)], [home, []], 'Voltar fecha a biblioteca');
  await p.evaluate(() => { document.getElementById('colbtn').click(); return new Promise((ok) => setTimeout(() => { document.getElementById('colclose').click(); setTimeout(() => { document.getElementById('library-open').click(); setTimeout(ok, 500); }, 1); }, 200)); });
  t.eq(await open(p), ['library'], 'fechar uma janela e abrir outra de seguida não fecha a segunda'); await back(p); t.eq([p.url(), await open(p)], [home, []], 'e o Voltar continua certo');
  await p.click('#colbtn'); await p.waitForTimeout(150); await p.click('#colclose'); await p.waitForTimeout(250); await swap(p); await p.waitForTimeout(150); await p.click('#swapoff'); await p.waitForTimeout(250);
  t.eq(JSON.stringify(await moves(p)), kept, 'nada disto mexe nas cartas'); await tap(p, '5'); await waitOwned(p, { 1: 1, 2: 3, 5: 1 });
  // Opening another album reloads the page; the Back step must never cancel that, however slow the phone.
  const slow = await p.context().newCDPSession(p); await slow.send('Network.enable'); await slow.send('Network.emulateNetworkConditions', { offline: false, latency: 120, downloadThroughput: 1e6, uploadThroughput: 1e6 });
  const list = ['mundial26', 'idolos', 'mundial26', 'idolos', 'mundial26', 'idolos', 'mundial26', 'idolos'];
  for (const [i, pick] of list.entries()) {
    const title = pick === 'idolos' ? /Ídolos/ : /Mundial/, byLibrary = i > 1;                                      // the library closes itself first, which also takes the Back step away
    await p.click(byLibrary ? '#library-open' : '#colbtn'); await p.waitForTimeout(120); await p.evaluate(() => { window.before = true; }); await p.click(byLibrary ? '[data-library-entry=' + (pick === 'idolos' ? 'lib_idolos202627' : 'lib_mundial2026') + '] [data-library-action=open_builtin]' : '[data-pick=' + pick + ']');
    await p.waitForFunction(() => !window.before && document.querySelector('#sections .sechead'), null, { timeout: 5000 }).catch(() => t.ok(false, 'volta ' + i + ': a página não mudou')); t.match(await p.textContent('#coltitle'), title, 'abre o álbum ' + pick); await p.waitForTimeout(300);
  }
  await p.goBack(); t.match(p.url(), /robots\.txt$/, 'sem nada aberto, um só Voltar sai da app');

  const q = await t.open({ width: 412, noReady: true, init: { fn: () => { window.jumps = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.jumps += e.value; })).observe({ type: 'layout-shift', buffered: true }); } }, siteOpts: {} });
  // The script arrives after the first paint, as on a slow phone.
  const c = await q.context().newCDPSession(q); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 50, downloadThroughput: 4e5, uploadThroughput: 1e5 });
  await q.reload(); await q.waitForSelector('#sections .slot'); await q.waitForTimeout(700); const jumps = await q.evaluate(() => window.jumps); t.ok(jumps < 0.1, 'a página não salta ao abrir: ' + jumps.toFixed(3)); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  // Text on coloured buttons is readable outdoors.
  const ratio = await q.evaluate(() => { const L = (s) => { const [r, g, b] = s.match(/[\d.]+/g).map(Number).map((v) => ((v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; }; return [...document.querySelectorAll('a.wa')].map((e) => { const s = getComputedStyle(e), a = L(s.color), b = L(s.backgroundColor); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }); });
  t.ok(ratio.length && ratio.every((r) => r >= 4.5), 'WhatsApp com contraste suficiente: ' + ratio.map((r) => r.toFixed(1)));
} };
