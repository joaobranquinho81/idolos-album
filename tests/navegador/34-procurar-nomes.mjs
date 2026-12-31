import { typeAdd, waitOwned, openTool, moves } from './apoio/lib.mjs'; import { pick } from './29-colecoes-separadas.mjs';
export default { title: 'Procurar pelo nome: com ou sem acentos, mostra se tens, e nunca junta sozinho', async run(t) {
  const p = await t.open(); await typeAdd(p, '2x2'); await waitOwned(p, { 2: 2 }); await openTool(p, 'needit');
  const ask = async (s) => { await p.fill('#q', s); return (await p.textContent('#qout')).trim(); };
  t.match(await ask('aursnes'), /^2Fredrik Aursnes · 1 repetida63Fredrik Aursnes · falta/, 'nome completo, todas as cartas desse jogador, com o que tens'); t.match(await ask('Aurs'), /Aursnes/, 'só o início chega');
  t.match(await ask('goncalo ina'), /^8Gonçalo Inácio · falta/, 'sem acentos e com dois nomes'); t.eq(await ask('GONÇALO INÁCIO'), await ask('goncalo inacio'), 'maiúsculas e acentos dão o mesmo');
  t.ok((await ask('joao'), (await p.$$('#qout [data-see]')).length) > 1, 'um nome comum mostra vários'); t.match(await ask('zzzz'), /Não encontrei/, 'nome que não existe'); t.match(await ask('S3 12'), /S3.*12/, 'os números continuam iguais');
  await ask('aursnes'); await p.click('#qout [data-see="2"]'); t.match(await p.textContent('#vcap'), /Carta 2 · tens 2/, 'tocar abre a carta'); await p.click('#vclose');
  await p.fill('#quickadd', 'aurs'); t.match(await p.textContent('#quickprev'), /Fredrik Aursnes/, 'também na caixa de cima'); const n = (await moves(p)).length;
  await p.press('#quickadd', 'Enter'); await p.waitForTimeout(300); t.eq(await p.isVisible('#viewer'), false, 'com várias cartas, Enter não escolhe por ti'); t.match(await p.textContent('#live'), /Toca/, 'pede para tocar na certa');
  await p.fill('#quickadd', 'alexander bah'); await p.press('#quickadd', 'Enter'); await p.waitForTimeout(300); t.ok(await p.isVisible('#viewer'), 'Enter abre a carta'); t.eq((await moves(p)).length, n, 'e não junta nada'); await p.click('#vclose');
  await p.fill('#quickadd', 'joao'); await p.press('#quickadd', 'Enter'); await p.waitForTimeout(300); t.eq((await moves(p)).length, n, 'com vários também não'); await p.fill('#quickadd', '');
  await pick(p, 'mundial26'); await p.fill('#quickadd', 'aursnes'); t.ok(!/Fredrik/.test(await p.textContent('#quickprev')), 'só procura na coleção aberta');
} };
