import fs from 'node:fs'; import { KEY, PREFS, typeAdd, openTool, ownedOf, canon } from './apoio/lib.mjs';
import { pick, ready2, saved, until } from './29-colecoes-separadas.mjs';
const WC = 'mundial-2026-album-moves';
const file = (body, name = 'c.txt') => ({ name, mimeType: 'text/plain', buffer: Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)) });
const all = (p) => p.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => /-moves$|-prometidas$|^colecoes-minhas$/.test(k))));
const get = async (p) => { await openTool(p, 'history'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#fullsave')]); return fs.readFileSync(await d.path(), 'utf8'); };
const choose = async (p, body) => { await openTool(p, 'history'); await p.setInputFiles('#fullfile', file(body)); await p.waitForFunction(() => document.querySelector('#fullout').textContent.trim()); return p.textContent('#fullout'); };
const press = async (p, id) => { await Promise.all([p.waitForNavigation(), p.click(id)]); await ready2(p); };
export default { title: 'Cópia completa: tudo num ficheiro, reposto igual, sem duplicar, com volta atrás, e nada muda com um ficheiro estragado', async run(t) {
  const a = await t.open(); await typeAdd(a, '5 12x3 S1'); await until(a, KEY, { 5: 1, 12: 3, S1: 1 });
  await openTool(a, 'promised'); await a.fill('#pcodes', '12'); await a.fill('#pwho', 'Rui'); await a.click('#pform button');
  await a.waitForFunction((k) => {
    const promises = JSON.parse(localStorage.getItem(k) || '[]');
    return promises.length === 1 && promises[0].who === 'Rui' && promises[0].code === '12' && promises[0].n === 1 && !document.querySelector('#pform button').disabled;
  }, PREFS + '-prometidas');
  await a.evaluate((k) => localStorage.setItem(k + '-share', 'SEGREDO-DA-PARTILHA'), KEY);
  await pick(a, 'mundial26'); await typeAdd(a, 'POR 1 5x2'); await until(a, WC, { 'POR 1': 1, 'POR 5': 2 });
  await a.click('#colbtn'); await a.click('#colnew summary'); await a.fill('#colname', 'Liga Exemplo'); await a.fill('#colsize', '50'); await Promise.all([a.waitForNavigation(), a.click('#colform [type=submit]')]); await a.waitForSelector('.slot'); await ready2(a);
  await typeAdd(a, '7 8x2'); const own = await a.evaluate(() => JSON.parse(localStorage.getItem('colecoes-minhas'))[0].id), OWN = 'colecao-' + own + '-moves'; await until(a, OWN, { 7: 1, 8: 2 });
  const text = await get(a), full = JSON.parse(text), was = await all(a);
  t.eq(full.collections.map((c) => c.title), ['Ídolos 2026-27', 'Mundial 2026', 'Liga Exemplo'], 'as três coleções estão no ficheiro'); t.ok(!text.includes('SEGREDO'), 'a chave de partilha não vai no ficheiro');

  const b = await t.open(); const plan = await choose(b, text); t.match(plan, /Ídolos 2026-27: 0? ?.*de 0 para 5/, 'mostra o que vai mudar (' + plan.slice(0, 160) + ')'); t.match(plan, /Liga Exemplo: 3, coleção nova/, 'e a coleção nova'); t.eq(Object.keys(await all(b)).filter((k) => /moves/.test(k)).length, 0, 'antes de confirmar nada muda');
  await press(b, '#fullgo'); t.eq(canon(await all(b)), canon(was), 'num telemóvel vazio fica igual: quantidades, histórico, coleções e prometidas'); t.match(await b.textContent('#live'), /reposta/, 'e diz que repôs');
  await choose(b, text); await press(b, '#fullgo'); t.eq(canon(await all(b)), canon(was), 'repor duas vezes não duplica nada');

  const c = await t.open(); await typeAdd(c, '5x4 9'); await until(c, KEY, { 5: 4, 9: 1 }); await choose(c, text); await press(c, '#fullgo');
  t.eq(ownedOf(await saved(c, KEY)), { 5: 1, 12: 3, S1: 1 }, 'com outras cartas: fica exatamente como a cópia'); t.ok((await saved(c, KEY)).length >= 3, 'o histórico deste telemóvel não se perde');
  await openTool(c, 'history'); await press(c, '#fullundo'); t.eq(ownedOf(await saved(c, KEY)), { 5: 4, 9: 1 }, 'desfazer volta ao que estava'); t.eq(await c.evaluate(() => JSON.parse(localStorage.getItem('colecoes-minhas') || '[]')), [], 'sem a coleção que veio com a cópia'); t.eq(ownedOf(await saved(c, WC)), {}, 'nem cromos do Mundial'); t.ok(!(await c.evaluate((k) => localStorage.getItem(k + '-prometidas'), PREFS)), 'nem prometidas');

  const before = canon(await all(c)), bad = (f) => { const x = JSON.parse(text); f(x); return x; };
  for (const [name, body, says] of [['cortado a meio', text.slice(0, text.length / 2), /estragado|não é uma cópia/], ['outro ficheiro', 'olá', /não é uma cópia/], ['versão futura', bad((x) => { x.version = 2; }), /versão mais recente/], ['quantidade negativa', bad((x) => { x.collections[0].moves[0].add['5'] = -3; }), /estragado/], ['carta que não existe', bad((x) => { x.collections[0].moves[0].add['999'] = 1; }), /estragado/], ['falta um movimento', bad((x) => { x.collections[1].moves.pop(); }), /estragado/], ['coleção repetida', bad((x) => { x.collections.push(x.collections[0]); }), /estragado/], ['prometida inventada', bad((x) => { x.collections[0].promises[0].n = 1.5; }), /estragado/]]) {
    t.match(await choose(c, body), says, name + ': recusado com uma explicação'); t.ok(!(await c.$('#fullgo')), name + ': sem botão para repor'); t.eq(canon(await all(c)), before, name + ': nada mudou'); await c.evaluate(() => { document.querySelector('#fullout').innerHTML = ''; });
  }
  // no room left half-way through: everything goes back
  await choose(c, text); await c.evaluate(() => { const set = Storage.prototype.setItem; let n = 0; Storage.prototype.setItem = function (k, v) { if (/-moves$/.test(k) && ++n === 2) throw new DOMException('cheio', 'QuotaExceededError'); return set.call(this, k, v); }; });
  await c.click('#fullgo'); await c.waitForFunction(() => /Não há espaço/.test(document.querySelector('#fullout').textContent)); t.match(await c.textContent('#fullout'), /Não há espaço/, 'sem espaço: explica'); t.eq(canon(await all(c)), before, 'e fica tudo como estava');
  // damaged data on the phone is never overwritten
  const d = await t.open(); await d.evaluate((k) => localStorage.setItem(k, '{estragado'), WC); t.match(await choose(d, text), /danificados/, 'dados danificados neste telemóvel: não repõe por cima'); t.eq(await d.evaluate((k) => localStorage.getItem(k), WC), '{estragado', 'e não lhes toca');
} };
