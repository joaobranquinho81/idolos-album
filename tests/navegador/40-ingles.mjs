import fs from 'node:fs';
import { KEY, typeAdd, waitOwned, openTool, domTap, hold, rawMoves } from './apoio/lib.mjs';
// Portuguese that must never be seen while the page is in English. Names of players, clubs and events are data, not texts of the page.
const PT = /\b(não|sem|para|com|uma|que|teu|tua|cartas?|cromos?|repetidas?|prometidas?|falta[ms]?|tens|tenho|juntar|trocar?|guardar?|guardado|coleç\S+|álbu\S+|fechar|cancelar|desfazer|escreve|toca|cópia|telemóvel|número|abrir|mostrar|esconder|mudar|dás|dou|recebo|nova|novas|de|da|em|ou)\b|[a-z]ç[ãõ]/i;
export const leftovers = (p) => p.evaluate(([re, flags]) => {
  const names = [...document.querySelectorAll('.front-player,.front-club')].map((e) => e.textContent).sort((a, b) => b.length - a.length);
  const bad = new RegExp(re, flags), out = new Set(), data = '.front-player,.front-club,.community-events,#community-events,#community-updates,#community-sources,#library-list,textarea,script,style,option,#langbtn,[lang=pt]';
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.nodeType === 3 ? n.parentElement : n; if (e.closest(data)) continue;
    const texts = n.nodeType === 3 ? [n.data] : ['aria-label', 'placeholder', 'title'].filter((a) => n.id !== 'rsttext' || a !== 'placeholder').map((a) => n.getAttribute(a) || '');
    for (let x of texts) { if (x.length > 2) for (const name of names) x = x.replace(name, ''); if (bad.test(x)) out.add(x.replace(/\s+/g, ' ').trim()); }
  }
  return [...out];
}, [PT.source, PT.flags]);
const settled = (p) => p.waitForFunction(() => document.getElementById('updated').textContent === 'saved on this phone');
export default { title: 'Inglês em toda a app: num telemóvel inglês nada fica em português; mudar de língua não toca nos dados', async run(t) {
  const p = await t.open({ locale: 'en-GB' }); p.setDefaultTimeout(8000); const clean = async (where) => t.eq(await leftovers(p), [], 'português à vista: ' + where);
  if (/language: "pt"/.test(await p.content())) await p.click('#langbtn');      // a private copy may start in Portuguese on every phone
  await settled(p); t.eq(await p.evaluate(() => document.documentElement.lang), 'en-GB', 'a página diz que está em inglês'); await clean('ao abrir');
  t.ok(!/cromos\.pt|cromixapp|laststicker|swappaloo|cromosrepes|misfiguritas/i.test(await p.content()), 'a app não manda ninguém para sites concorrentes');
  await p.fill('#quickadd', '5 9999 bla 10x2'); t.match(await p.textContent('#quickprev'), /9999does not exist in this collection.*5new/, 'aviso antes de juntar'); await clean('aviso antes de juntar');
  await typeAdd(p, '5 10x3 26x2 999'); await waitOwned(p, { 5: 1, 10: 3, 26: 2 }); t.match(await p.textContent('#live'), /Not in this collection: 999/, 'diz o que não juntou'); await clean('depois de juntar');
  await domTap(p, 7); await waitOwned(p, { 5: 1, 7: 1, 10: 3, 26: 2 }); await settled(p); t.match(await p.textContent('#count'), /4\s*of 314/, 'total'); await clean('depois de um toque');
  await hold(p, '26'); t.match(await p.textContent('#vcap'), /Card 26 · you have 2/, 'janela da carta'); await clean('janela da carta'); await p.click('#vclose');
  await openTool(p, 'q'); await p.fill('#q', '26 100'); await p.press('#q', 'Enter'); await clean('preciso desta');
  await openTool(p, 'pcodes'); await p.fill('#pcodes', '10'); await p.fill('#pwho', 'Ann'); await p.press('#pwho', 'Enter');
  await p.waitForFunction(() => /Ann/.test(document.getElementById('plist').textContent)); await clean('prometidas');
  await openTool(p, 'swapper'); await openTool(p, 'friend'); await p.fill('#friend', 'Spares: 60, 61\nMissing: 26, AU-1'); await p.waitForTimeout(400); await clean('lista do outro');
  await p.fill('#dget', '60'); await p.fill('#dgive', '26 5 300'); await p.click('#doswap'); await clean('troca com erros');
  await p.fill('#dget', '60 AU-2'); await p.fill('#dgive', '26 5'); await p.click('#doswap'); await p.waitForSelector('#swapout .tile'); await clean('entrega da troca');
  for (const x of await p.$$('#swapout .tile')) await x.click(); await p.click('#swapyes'); await p.waitForSelector('#rmsg');
  t.match(await p.inputValue('#rmsg'), /swap done[\s\S]*You get: 5, 26[\s\S]*You give: 60, AU-2/, 'recibo em inglês'); await clean('troca feita');
  await openTool(p, 'qrbtn'); await p.click('#qrbtn'); await clean('código QR');
  const now = { 7: 1, 10: 3, 26: 1, 60: 1, 'AU-2': 1 }; await waitOwned(p, now);
  await openTool(p, 'rsttext'); await p.fill('#rsttext', await p.inputValue('#bktext') + ', 200x2'); await p.click('#rstcheck'); await p.waitForSelector('#rstgo'); await clean('diferenças da cópia');
  await p.click('#rstgo'); await waitOwned(p, { ...now, 200: 2 }); await clean('cópia reposta e histórico');
  t.match(await p.textContent('#log'), /Copy restored[\s\S]*Swap: I got[\s\S]*typed/, 'histórico em inglês'); t.ok(/"note":"escritas"/.test(await rawMoves(p)) && /"note":"cópia reposta"/.test(await rawMoves(p)), 'no telemóvel as notas ficam como sempre ficaram');
  await openTool(p, 'fullsave'); const [file] = await Promise.all([p.waitForEvent('download'), p.click('#fullsave')]); await clean('cópia completa guardada');
  await p.setInputFiles('#fullfile', await file.path()); await p.waitForSelector('#fullgo'); t.match(await p.textContent('#fullout'), /the same as you have/, 'revisão do ficheiro'); await clean('revisão da cópia completa');
  await p.setInputFiles('#fullfile', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('{"format":"colecoes-copia-completa"') }); await p.waitForFunction(() => /damaged or incomplete/.test(document.getElementById('fullout').textContent)); await clean('ficheiro estragado');
  for (const id of ['community-open', 'finish-open', 'library-open']) if (await p.locator('#' + id).count()) { await p.evaluate((x) => document.getElementById(x).click(), id); await p.waitForTimeout(150); await clean(id); await p.keyboard.press('Escape'); }

  // The language changes in the page that is already open; nothing that is saved changes, and it comes back exactly as before.
  const store = () => p.evaluate(() => JSON.stringify(Object.entries({ ...localStorage }).filter(([k]) => !/language|colecoes-ui/.test(k)).sort())), seen = () => p.evaluate(() => document.body.innerText);
  const words = async () => (await seen()).replace(/\s+/g, ' '), album = await rawMoves(p);
  await p.click('#langbtn'); t.eq(await p.evaluate(() => [document.documentElement.lang, document.getElementById('langbtn').textContent, document.getElementById('updated').textContent]), ['pt-PT', 'EN', 'guardado neste telemóvel'], 'passa a português'); t.match(await words(), /Ferramentas/, 'as ferramentas em português');
  const inPortuguese = await store(); await p.click('#langbtn'); await clean('de volta ao inglês'); t.eq(await rawMoves(p), album, 'o álbum ficou igual'); await p.click('#langbtn'); t.eq(await store(), inPortuguese, 'tudo o que está guardado ficou igual, letra a letra');
  await p.reload(); await p.waitForSelector('#sections .slot'); t.eq(await p.textContent('#updated'), 'guardado neste telemóvel', 'a escolha fica para a próxima vez'); await p.click('#langbtn');

  // The other collections: the World Cup says stickers and has the names of the teams in English.
  await p.click('#colbtn'); await clean('as coleções'); await Promise.all([p.waitForNavigation(), p.click('[data-pick="mundial26"]')]); await p.waitForSelector('.sechead.team'); await settled(p);
  t.eq(await p.textContent('#coltitle'), 'World Cup 2026', 'título'); await clean('Mundial'); t.eq(await p.evaluate(() => document.getElementById('toolgrid').textContent.match(/[^.]*\bcards?\b[^.]*/gi) || []), [], 'no Mundial são cromos (stickers)');
  await p.fill('#quickadd', 'Germany'); await p.press('#quickadd', 'Enter'); await p.waitForSelector('.slot[data-code="GER 1"]'); await p.fill('#quickadd', 'Alemanha'); t.eq(await p.locator('#quickprev [data-team="GER"]').count(), 1, 'os dois nomes servem');
  await typeAdd(p, 'GER 1x2 FWC 3'); await p.waitForFunction(() => /1 spare/.test(document.getElementById('subline').textContent)); await clean('Mundial com cromos');
  await p.click('#colbtn'); await p.click('#colnew summary'); await p.fill('#colname', 'My league'); await p.fill('#colsize', '30'); await Promise.all([p.waitForNavigation(), p.click('#colform [type=submit]')]); await p.waitForSelector('#sections .slot'); await settled(p);
  t.eq(await p.textContent('#coltitle'), 'My league', 'o nome escrito pela pessoa não se traduz'); await clean('coleção própria');
  t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'a página inglesa cabe no telemóvel');
} };
