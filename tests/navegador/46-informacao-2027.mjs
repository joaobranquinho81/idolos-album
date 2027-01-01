import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { KEY, typeAdd, waitOwned } from './apoio/lib.mjs';
const own = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../app/feeds/uk-pt.json'), 'utf8'));
const newer = () => { const x = JSON.parse(JSON.stringify(own)); x.revision += 1; x.collections.forEach((c) => { c.markets = ['GB']; }); x.events.push({ ...x.events[0], id: 'evt-invented-46', title: 'Encontro Inventado', city: 'Porto', venue: 'Sala de Teste', countryCode: 'PT', startDate: '2027-11-20', endDateInclusive: '2027-11-20', sourceURL: 'https://encontro-inventado.pt/' }); return x; };
const show = async (p) => { if (!await p.evaluate(() => document.getElementById('community').open)) await p.click('#community-open'); await p.waitForSelector('#community[open]'); };
const titles = (p) => p.$$eval('#community-event-list h4', (l) => l.map((x) => x.textContent)), state = (p) => p.textContent('#community-offline');
const album = (p) => p.evaluate((k) => localStorage.getItem(k + '-moves'), KEY);
export default { title: 'Lançamentos e encontros de 2027: país à escolha, informação nova sem mexer no álbum, sem rede fica a última boa', async run(t) {
  let answer = { status: 200, contentType: 'application/json', body: JSON.stringify(own) }, asked = 0;
  const p = await t.open({ locale: 'pt-PT' }); p.setDefaultTimeout(8000); await p.route('**/feeds/uk-pt.json', (r) => { asked++; return answer ? r.fulfill(answer) : r.abort(); });
  await typeAdd(p, '5 10x2'); await waitOwned(p, { 5: 1, 10: 2 }); const before = await album(p);
  t.eq(asked, 0, 'abrir o álbum não pede nada à rede'); await show(p); await p.waitForFunction(() => /confirmada agora/.test(document.getElementById('community-offline').textContent)); t.eq(asked, 1, 'pede ao abrir');
  await p.check('#community-past'); t.eq((await titles(p)).length, 25, 'os encontros confirmados'); await p.click('#community-events [data-community-country=PT]'); t.eq(await titles(p), ['Coimbra Card Show'], 'só Portugal');
  await p.click('[data-community-page=releases]'); t.eq(await p.locator('#community-release-list article').count(), 5, 'os lançamentos não herdam o filtro dos encontros');
  const red = await p.textContent('[data-community-release=lib_toppsreddevils202627]'); t.match(red, /Anunciada/, 'anunciada'); t.ok(!/À venda/.test(red), 'não diz que já saiu'); t.match(red, /27 de janeiro de 2027/, 'data exata');
  const pl = await p.textContent('[data-community-release=lib_toppspremierleague202627]'); t.match(pl, /À venda/, 'à venda'); t.match(pl, /Lista confirmada/, 'lista'); t.match(await p.textContent('[data-community-release=lib_paniniefl202627]'), /Lista por confirmar/, 'uma lista por confirmar não parece pronta'); t.match(pl, /Sem imagens autorizadas/, 'imagens'); t.match(pl, /Data exata por confirmar/, 'não inventa a data');
  await p.click('#community-releases [data-release-market=PT]'); t.eq(await p.$$eval('#community-release-list article', (l) => l.map((x) => x.dataset.communityRelease)), ['lib_paninififa365stickers2027', 'lib_paninififa365adrenalyn2027'], 'Portugal: só o que lá se vende'); await p.click('#community-releases [data-release-market=all]');
  await p.selectOption('#community-language', 'en'); t.match(await p.textContent('[data-community-release=lib_paniniefl202627]'), /On sale.*Checklist to be confirmed/s, 'inglês'); t.eq(await p.locator('#community-release-list article').count(), 5, 'a língua não muda o país'); await p.selectOption('#community-language', 'pt');
  t.eq(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'cabe no ecrã');

  answer = { status: 200, contentType: 'application/json', body: JSON.stringify(newer()) }; await p.reload(); await p.waitForSelector('.slot'); await show(p); await p.check('#community-past');
  await p.waitForFunction(() => /Encontro Inventado/.test(document.getElementById('community-event-list').textContent)); t.ok(true, 'a informação nova aparece sem nova versão da app');
  await p.click('[data-community-page=releases]'); await p.click('#community-releases [data-release-market=PT]'); t.eq(await p.locator('#community-release-list article').count(), 0, 'país sem coleções'); t.match(await p.textContent('#community-release-list'), /Ainda não há/, 'di-lo'); await p.click('#community-releases [data-release-market=all]'); await p.click('[data-community-page=events]');
  for (const [what, a] of [['sem rede', null], ['erro do servidor', { status: 503, body: 'x' }], ['página em vez de dados', { status: 200, contentType: 'text/html', body: '<html>' }], ['mais antiga', { status: 200, contentType: 'application/json', body: JSON.stringify(own) }], ['estragada', { status: 200, contentType: 'application/json', body: JSON.stringify({ ...newer(), revision: 99, events: [{}] }) }]]) {
    answer = a; await p.reload(); await p.waitForSelector('.slot'); await show(p); await p.check('#community-past'); await p.waitForFunction(() => /última informação guardada/.test(document.getElementById('community-offline').textContent)); t.eq((await titles(p)).length, 26, what + ': fica a última informação boa'); t.match(await state(p), /2027/, what + ': mostra a data');
  }
  await p.evaluate(() => localStorage.setItem('collectibles.information.v1', '{estragado')); await p.reload(); await p.waitForSelector('.slot'); await show(p); await p.check('#community-past'); t.eq((await titles(p)).length, 25, 'cópia guardada estragada: usa a que vem na app');
  t.eq(await album(p), before, 'o álbum não mudou nem um carácter');
} };
