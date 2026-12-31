import { KEY, ready, typeAdd, ownedOf, canon } from './apoio/lib.mjs';
const WC = 'mundial-2026-album-moves';
export const saved = (p, k) => p.evaluate((x) => JSON.parse(localStorage.getItem(x) || '[]'), k);
export async function pick(p, id) { await p.click('#colbtn'); await Promise.all([p.waitForNavigation(), p.click('[data-pick="' + id + '"]')]); await ready2(p, id); }
export async function ready2(p) { await p.waitForSelector('#sections .sechead'); await p.waitForFunction(() => /guardado/.test(document.getElementById('updated').textContent)); }
export async function until(p, k, want) { let g; for (let i = 0; i < 60; i++) { g = ownedOf(await saved(p, k)); if (canon(g) === canon(want)) break; await p.waitForTimeout(80); } return g; }
export default { title: 'Coleções: o Ídolos abre como sempre; mudar, juntar e voltar nunca mistura nada', async run(t) {
  const p = await t.open();
  t.eq(await p.textContent('#coltitle'), 'Ídolos 2026-27', 'sem escolha guardada abre o Ídolos');
  await typeAdd(p, '5 10 26x2'); t.eq(await until(p, KEY, { 5: 1, 10: 1, 26: 2 }), { 5: 1, 10: 1, 26: 2 }, 'Ídolos guardado');
  const before = await p.evaluate((k) => localStorage.getItem(k), KEY);
  await p.evaluate(() => document.querySelector('.slot[data-code="7"]').click());       // a tap not yet saved when the collection changes
  await pick(p, 'mundial26');
  t.eq(ownedOf(await saved(p, KEY)), { 5: 1, 7: 1, 10: 1, 26: 2 }, 'o toque por gravar não se perdeu ao mudar');
  t.ok((await p.evaluate((k) => localStorage.getItem(k), KEY)).startsWith(before.slice(0, -1)), 'o que estava gravado ficou igual');
  t.eq((await p.textContent('#count')).replace(/\s+/g, ' ').trim(), '0 de 980', 'Mundial vazio, de 980');
  const ido = await p.evaluate((k) => localStorage.getItem(k), KEY);
  t.eq(await p.locator('.sechead.team').count(), 49, '48 seleções e os especiais'); t.eq(await p.locator('.slot').count(), 0, 'tudo fechado ao abrir');
  await typeAdd(p, 'por 5 10x2 bra 3-5 00 fwc 1'); const w = { 'POR 5': 1, 'POR 10': 2, 'BRA 3': 1, 'BRA 4': 1, 'BRA 5': 1, '00': 1, 'FWC 1': 1 };
  t.eq(await until(p, WC, w), w, 'escrever várias seleções de uma vez');
  await p.fill('#quickadd', 'portug'); await p.press('#quickadd', 'Enter'); await p.waitForSelector('.slot[data-code="POR 1"]');
  t.eq(await p.locator('.slot').count(), 20, 'escrever o nome abre só essa seleção');
  t.ok(await p.evaluate(() => { const r = document.querySelector('.sechead[data-fold=POR]').getBoundingClientRect(); return r.top > 40 && r.top < 140; }), 'e a página sobe até lá'); t.eq(await p.isVisible('#gridbtn'), false, 'sem o botão da grelha');
  t.ok((await p.textContent('.sechead[data-fold=POR]')).includes('2 / 20'), 'progresso da seleção');
  await p.click('.slot[data-code="POR 1"]'); await p.click('.slot[data-code="POR 10"] .minus'); const w2 = { ...w, 'POR 1': 1, 'POR 10': 1 };
  t.eq(await until(p, WC, w2), w2, 'tocar junta, − tira');
  await p.click('.sechead[data-fold=POR]'); t.eq(await p.locator('.slot').count(), 0, 'tocar outra vez fecha');
  await p.click('#colbtn'); await p.click('#colnew summary');
  for (const [n, s, re] of [['mundial 2026', '10', /Já tens/], ['Liga', '0', null]]) { await p.fill('#colname', n); await p.fill('#colsize', s); await p.click('#colform [type=submit]'); if (re) t.match(await p.textContent('#colmsg'), re, 'recusa ' + n); }
  await p.fill('#colname', '<b>Liga</b> 2025-26'); await p.fill('#colsize', '300'); await p.click('label[for=colw-s]'); await Promise.all([p.waitForNavigation(), p.click('#colform [type=submit]')]); await ready2(p);
  t.eq(await p.textContent('#coltitle'), '<b>Liga</b> 2025-26', 'o nome é só texto'); t.eq(await p.locator('.slot').count(), 300, '300 números');
  t.match(await p.textContent('#needit summary'), /Preciso deste\?/, 'fala de cromos');
  await typeAdd(p, '1 2 300 301'); const own = await p.evaluate(() => JSON.parse(localStorage.getItem('colecoes-minhas'))[0].id);
  t.eq(await until(p, 'colecao-' + own + '-moves', { 1: 1, 2: 1, 300: 1 }), { 1: 1, 2: 1, 300: 1 }, 'coleção juntada em casa guarda; 301 não existe');
  await p.click('#colbtn'); t.eq(await p.locator('.colrow .pick small').allTextContents(), ['5 de 314'.replace('5', '4'), '8 de 980', '3 de 300'], 'a lista mostra o progresso de cada uma');
  await p.click('[data-edit]'); await p.fill('#colsize', '200'); await p.click('#colform [type=submit]'); t.match(await p.textContent('#colmsg'), /número 300/, 'não deixa esconder o que já lá está');
  await p.fill('#colsize', '320'); await Promise.all([p.waitForNavigation(), p.click('#colform [type=submit]')]); await ready2(p); t.eq(await p.locator('.slot').count(), 320, 'aumentar'); t.eq(await p.locator('.slot.have').count(), 3, 'sem perder nada');
  await pick(p, 'idolos'); t.eq(await p.evaluate((k) => localStorage.getItem(k), KEY), ido, 'Ídolos ficou exatamente igual, letra por letra');
  t.eq(await p.locator('.slot.have').count(), 4, 'e aparece igual'); t.match(await p.textContent('#needit summary'), /Preciso desta\?/, 'fala de cartas');
  await p.reload(); await ready(p); t.eq(await p.textContent('#coltitle'), 'Ídolos 2026-27', 'lembra-se da última escolhida');
} };
