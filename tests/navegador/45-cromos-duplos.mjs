import { KEY, moves as idolosMoves, typeAdd, waitOwned } from './apoio/lib.mjs';
// Invented clubs and players. The shape is the real one: many clubs, and stickers that fill one place in each of two clubs.
const CLUBS = Array.from({ length: 14 }, (_, i) => 'Clube Inventado ' + String.fromCharCode(65 + i)), none = { status: 'none', url: null };
const catalogue = (revision, extra = []) => ({ schemaVersion: 1, id: 'cat_duplos45', revision, title: 'Liga Inventada 2099', word: 'cromo', publisher: 'Editora inventada', season: '2099', edition: 'Teste', market: 'Teste',
  release: { precision: 'unknown', value: null }, source: { label: 'Dados inventados para testes', url: null, recordedOn: null },
  sections: [...CLUBS.map((name, i) => ({ id: 'clube-' + i, name, kind: 'base' })), { id: 'duplos', name: 'Cromos duplos', kind: 'base' }, { id: 'extras', name: 'Extras', kind: 'optional' }],
  cards: [...CLUBS.flatMap((club, i) => [1, 2].map((n) => ({ code: String(i * 2 + n), section: 'clube-' + i, name: n === 1 ? 'Emblema' : 'Jogador ' + club.slice(-1), club, image: none }))),
    { code: '30a-41a', aliases: ['30a', '41a'], section: 'duplos', name: 'Ana Exemplo / Rui Modelo', club: CLUBS[0] + ' / ' + CLUBS[13], image: none },
    { code: '30b-52a', aliases: ['30b', '52a'], section: 'duplos', name: 'Eva Prova / Gil Teste', club: CLUBS[0] + ' / ' + CLUBS[5], image: none },
    { code: 'X1', section: 'extras', name: 'Extra', club: '', image: none }, ...extra] });
const KEY45 = 'colecao-cat_duplos45-moves';
const held = (page) => page.evaluate((k) => { const o = {}; for (const m of JSON.parse(localStorage.getItem(k) || '[]')) if (!m.undone) { for (const [c, n] of Object.entries(m.add || {})) o[c] = (o[c] || 0) + n; for (const [c, n] of Object.entries(m.remove || {})) o[c] = (o[c] || 0) - n; } return Object.fromEntries(Object.entries(o).filter(([, n]) => n)); }, KEY45);
async function bring(page, data) {
  await page.evaluate(() => { document.getElementById('cols').open || document.getElementById('colbtn').click(); document.getElementById('catimport').open = true; });
  await page.setInputFiles('#catfile', { name: 'liga.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await page.waitForSelector('#catconfirm'); await Promise.all([page.waitForNavigation(), page.click('#catconfirm')]); await page.waitForSelector('.sechead');
}
const preview = async (page, text) => { await page.fill('#quickadd', text); return page.textContent('#quickprev'); };

export default { title: 'Cromos duplos: qualquer metade serve, conta uma vez; muitos clubes ficam arrumados', timeout: 90000, async run(t) {
  const p = await t.open(); await typeAdd(p, '5x2'); await waitOwned(p, { 5: 2 }); const before = JSON.stringify(await idolosMoves(p));
  await bring(p, catalogue(1));
  t.eq(await p.textContent('#coltitle'), 'Liga Inventada 2099', 'a coleção abre depois de confirmada');
  t.eq(await p.locator('.sechead[aria-expanded=true]').count(), 0, 'com muitos clubes, a página começa arrumada'); t.eq(await p.locator('.slot').count(), 0, 'sem centenas de cromos abertos');
  t.match(await preview(p, '41a 30B x2'), /30a-41a.*30b-52a.*×2/s, 'antes de juntar vê-se o cromo inteiro'); await p.press('#quickadd', 'Enter');
  await p.waitForFunction((k) => /30b-52a/.test(localStorage.getItem(k) || ''), KEY45); t.eq(await held(p), { '30a-41a': 1, '30b-52a': 2 }, 'cada cromo duplo guarda uma só quantidade');
  t.match(await preview(p, '30'), /30.*não existe/s, 'um número sem letra não escolhe uma metade por ti'); t.match(await preview(p, 'inventado n'), /Clube Inventado N.*30a-41a/s, 'o nome do segundo clube encontra o clube e o cromo duplo');
  await preview(p, 'Clube Inventado F'); await p.press('#quickadd', 'Enter'); await p.waitForSelector('.sechead[data-fold=clube-5][aria-expanded=true]'); t.eq(await p.locator('.slot').count(), 2, 'escrever o nome de um clube abre só esse clube');
  t.eq(await held(p), { '30a-41a': 1, '30b-52a': 2 }, 'procurar nunca junta');
  await preview(p, 'cromos duplos'); await p.press('#quickadd', 'Enter'); await p.waitForSelector('.slot[data-code="30a-41a"]');
  t.eq(await p.evaluate(() => [...document.querySelectorAll('.slot[data-code*="-"] .front-drawn i')].filter((i) => { const r = document.createRange(); r.selectNodeContents(i); const a = r.getBoundingClientRect(), b = i.closest('.front-drawn').getBoundingClientRect(); return a.left < b.left || a.right > b.right || !a.width; }).length), 0, 'o código comprido lê-se inteiro no desenho');
  await bring(p, catalogue(2, [{ code: '31a-42a', aliases: ['31a', '42a'], section: 'duplos', name: 'Novo / Nova', club: '', image: none }]));
  t.eq(await held(p), { '30a-41a': 1, '30b-52a': 2 }, 'uma lista mais completa mantém as quantidades'); t.match(await preview(p, '42a'), /31a-42a/, 'e traz os cromos novos'); await p.fill('#quickadd', '');
  await p.click('#swapbtn').catch(() => {}); await p.reload(); await p.waitForSelector('.sechead'); t.eq(await held(p), { '30a-41a': 1, '30b-52a': 2 }, 'fechar e abrir mantém tudo');
  await preview(p, Array.from({ length: 28 }, (_, i) => i + 1).join(' ')); await p.press('#quickadd', 'Enter'); await p.waitForFunction(() => /28 cromos/.test(document.querySelector('#live').textContent));
  t.ok((await p.textContent('#live')).length < 60, 'juntar muitos de uma vez dá um aviso curto, que não tapa a página');
  t.eq(await p.evaluate((k) => JSON.stringify(JSON.parse(localStorage.getItem(k))), KEY), before, 'o álbum Ídolos ficou igual, byte a byte');
} };
