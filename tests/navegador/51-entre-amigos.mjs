import { SHARES, typeAdd, waitOwned, openTool, rawMoves } from './apoio/lib.mjs';
// The social side starts with the people a collector already knows: whoever gave their link appears in a table
// that only this phone sees. Nothing new is sent anywhere, and a swap is proposed through the family's own WhatsApp.
const share = async (p) => { await openTool(p, 'share'); await p.click('#sharebtn'); await p.waitForSelector('#sharelink'); return '#ver=' + (await p.inputValue('#sharelink')).split('#ver=')[1]; };
const friends = async (p) => { await p.click('#community-open'); await p.click('[data-community-page=friends]'); await p.waitForSelector('#friends-list [data-friend],#friends-note:not(:empty)'); await p.waitForTimeout(500); };
const until = async (f, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await f()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };
const table = (p) => p.$$eval('#friends-list [data-friend]', (l) => l.map((x) => [x.querySelector('.friend-rank').textContent, x.querySelector('.friend-name').textContent, x.querySelector('.friend-count').textContent.replace(/\s+/g, ' ').trim()]));

export default { title: 'Entre amigos: tabela com quem te deu o link, trocas possíveis e proposta pelo WhatsApp, sem enviar nada de novo', async run(t) {
  if (!SHARES) {                                   // a copy without sharing says so, and asks nothing to anyone
    const asked = [], p = await t.open({ width: 390 }); p.on('request', (r) => { if (r.url().includes('/v1/')) asked.push(r.url()); });
    await friends(p); t.eq(await p.locator('#friends-list [data-friend]').count(), 0, 'sem tabela');
    t.match(await p.textContent('#friends-note'), /partilha.*desligada/, 'e com a razão à vista'); t.eq(asked, [], 'sem pedidos ao serviço de partilha');
    return;
  }
  const site = await t.site();
  const rita = await t.open({ width: 390 }); await typeAdd(rita, '1-50 60x2 61x2 20x2'); await waitOwned(rita, { 1: 1, 50: 1, 60: 2, 20: 2 }); const ritaLink = await share(rita);
  const ze = await t.open({ width: 390 }); await typeAdd(ze, '1-10'); await waitOwned(ze, { 10: 1 }); const zeLink = await share(ze);
  t.ok(await until(() => site.db.albums.size === 2), 'as duas coleções chegaram ao serviço');

  const me = await t.open({ width: 390 }); await typeAdd(me, '40-120 130x2 131x2'); await waitOwned(me, { 40: 1, 120: 1, 130: 2, 131: 2 });
  await friends(me); t.eq(await table(me), [['1', 'Tu', '83 de 314']], 'sozinho na tabela enquanto não segues ninguém'); t.match(await me.textContent('#friends-note'), /link[\s\S]*Partilhar com a família/, 'e explica como juntar um amigo, com o nome certo do sítio');
  await me.click('#community-close');
  for (const [link, name] of [[ritaLink, 'Rita'], [zeLink, 'Zé']]) {
    await me.goto(me.url().split('#')[0] + link); await me.waitForSelector('#viewbar:not([hidden])'); await me.waitForFunction(() => /Última alteração/.test(document.getElementById('viewwhen').textContent));
    await me.fill('#viewname', name); await Promise.all([me.waitForNavigation(), me.click('#viewback')]); await me.waitForSelector('#sections .slot');
  }
  const mine = await rawMoves(me), puts = site.db.albums.size;
  await friends(me);
  t.eq(await table(me), [['1', 'Tu', '83 de 314'], ['2', 'Rita', '52 de 314'], ['3', 'Zé', '10 de 314']], 'por ordem de quem tem mais cartas diferentes');
  t.eq(await me.$$eval('#friends-list [data-friend] .friend-swap', (l) => l.map((x) => x.textContent.replace(/\s+/g, ' ').trim())), ['Dás 2 · recebes 1', 'Dás 2 · recebes 0'], 'o que cada um pode dar ao outro, pelas repetidas');
  const wa = decodeURIComponent(await me.locator('#friends-list [data-friend]:nth-child(2) a.wa').getAttribute('href'));
  t.match(wa, /^https:\/\/wa\.me\/\?text=/, 'a proposta segue pelo WhatsApp, para quem tu escolheres'); t.match(wa, /Ídolos 2026-27[\s\S]*130[\s\S]*131[\s\S]*20/, 'com as cartas de um lado e do outro'); t.ok(!/Rita/.test(wa), 'sem o nome que deste neste telemóvel');
  await me.click('#community-close');

  await typeAdd(rita, '200-250'); await waitOwned(rita, { 250: 1 }); t.ok(await until(() => [...site.db.albums.values()].some((r) => Object.keys(JSON.parse(r.data) || {}).length === 103)), 'a Rita juntou 51 cartas');
  await friends(me); await me.waitForFunction(() => /103 de 314/.test(document.getElementById('friends-list').textContent));
  t.eq((await table(me)).map((r) => r[1]), ['Rita', 'Tu', 'Zé'], 'a tabela acompanha quem passa à frente');
  t.eq([await rawMoves(me), site.db.albums.size], [mine, puts], 'ver a tabela não muda o teu álbum nem escreve no serviço');
  await me.click('#community-close');

  await openTool(ze, 'share'); ze.once('dialog', (d) => d.accept()); await ze.click('#sharestop'); await ze.waitForSelector('#sharebtn'); await me.waitForTimeout(400); await friends(me); await me.waitForFunction(() => /deixou de partilhar/.test(document.getElementById('friends-list').textContent));
  t.eq((await table(me)).map((r) => r[1]), ['Rita', 'Tu'], 'quem deixa de partilhar sai da tabela'); t.eq(await me.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'nada sai do ecrã');
  await me.click('#community-close');

  // Opening Community again shows today's numbers, without touching the tab again.
  await typeAdd(me, '135'); await waitOwned(me, { 135: 1 }); await typeAdd(rita, '251'); await waitOwned(rita, { 251: 1 }); t.ok(await until(() => [...site.db.albums.values()].some((r) => Object.keys(JSON.parse(r.data) || {}).length === 104)), 'a Rita juntou mais uma');
  await me.click('#community-open'); await me.waitForSelector('#community-friends:not([hidden])');
  t.ok(await until(async () => JSON.stringify((await table(me)).map((r) => r[2])) === JSON.stringify(['104 de 314', '84 de 314'])), 'voltar a abrir a Comunidade mostra os números de agora, teus e dos amigos');
  await me.click('#community-close');

  // An autograph is only swapped for another autograph, here as everywhere else.
  await typeAdd(me, 'AU-1x2'); await waitOwned(me, { 'AU-1': 2 }); await friends(me);
  const swap = await me.locator('#friends-list [data-friend]:not(.me) .friend-swap').first().textContent(), offer = decodeURIComponent(await me.locator('#friends-list a.wa').first().getAttribute('href'));
  t.match(swap.replace(/\s+/g, ' '), /Dás 2 · recebes 1/, 'um autógrafo repetido não conta como carta a dar'); t.ok(!/AU-1/.test(offer), 'nem entra na proposta contra cartas normais');
  await me.click('#community-close');

  // A long proposal says how many are left out, in words that cannot be read as a card number.
  await typeAdd(me, '62-110'); await waitOwned(me, { 62: 2, 110: 2 }); await friends(me);
  t.match(decodeURIComponent(await me.locator('#friends-list a.wa').first().getAttribute('href')), /e mais 11\n/, 'a proposta longa diz quantas ficam de fora');
  await me.click('#community-close'); await me.click('#langbtn'); await me.waitForFunction(() => document.documentElement.lang.startsWith('en')); await friends(me);
  t.match(decodeURIComponent(await me.locator('#friends-list a.wa').first().getAttribute('href')), /and 11 more\n/, 'em inglês: and 7 more');
  await me.click('#community-close'); await me.click('#langbtn'); await me.waitForFunction(() => document.documentElement.lang.startsWith('pt'));

  // Level with a friend means the same place.
  const mineNow = Number((await me.evaluate(() => document.querySelector('#friends-list .me .friend-count').textContent)).split(' ')[0]), missing = 104 - mineNow;
  if (missing > 0) { await typeAdd(me, '140-' + (139 + missing)); await waitOwned(me, { [139 + missing]: 1 }); }
  await friends(me); t.eq((await table(me)).map((r) => [r[0], r[2]]), [['1', '104 de 314'], ['1', '104 de 314']], 'com o mesmo número de cartas, o mesmo lugar');

  // Tapping the tab again and again does not pile up requests for the same friend.
  let asked = 0; await me.route('**/v1/album/**', async (route) => { asked++; await new Promise((r) => setTimeout(r, 500)); await route.continue().catch(() => {}); });
  for (let i = 0; i < 6; i++) await me.click('[data-community-page=friends]'); await me.waitForTimeout(900); t.ok(asked <= 2, 'seis toques seguidos não fazem seis pedidos por amigo (' + asked + ')');
  await me.unroute('**/v1/album/**'); await me.click('#community-close');

  // A friend whose copy never arrived is named, not dropped in silence.
  const ritaId = ritaLink.slice(5).split(/[^0-9a-f-]/i)[0]; await me.evaluate((id) => localStorage.removeItem('idolos-view-' + id), ritaId); await me.route('**/v1/album/**', (route) => route.abort());
  await friends(me); await me.waitForTimeout(600); t.match(await me.textContent('#friends-list'), /Rita[\s\S]*sem resposta/, 'um amigo sem cópia guardada aparece com a razão');
  await me.unroute('**/v1/album/**');
} };
