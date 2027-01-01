import { SHARES, typeAdd, waitOwned, openTool } from './apoio/lib.mjs';
// What an independent review found in the opening: nothing may be cut, hidden, mislabelled or left behind.
const none = { status: 'none', url: null };
const catalogue = { schemaVersion: 1, id: 'cat_revisao53', revision: 1, title: 'Liga Inventada 2098', word: 'cromo', publisher: 'Editora inventada', season: '2098', edition: 'Teste', market: 'Teste',
  release: { precision: 'unknown', value: null }, source: { label: 'Dados inventados para testes', url: null, recordedOn: null }, sections: [{ id: 'a', name: 'Equipa A', kind: 'base' }],
  cards: [1, 2, 3, 4].map((n) => ({ code: String(n), section: 'a', name: 'Jogador ' + n, club: 'Equipa A', image: none })) };
const inView = (p, s) => p.evaluate((q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width > 0 && r.left >= 0 && r.right <= innerWidth + 0.5 && r.top >= 0 && r.bottom <= innerHeight + 0.5 && (top === e || e.contains(top)); }, s);
const newAlbum = async (p, name, size) => { await p.click('#colbtn'); await p.evaluate(() => { document.getElementById('colnew').open = true; }); await p.fill('#colname', name); await p.fill('#colsize', String(size)); await Promise.all([p.waitForNavigation(), p.click('#colform [type=submit]')]); await p.waitForSelector('#sections .slot'); };
const open = async (p, id) => { await p.click('#shelf [data-shelf="' + id + '"]'); await p.waitForFunction((i) => document.querySelector('#shelf [aria-current=true]')?.dataset.shelf === i && document.querySelector('#sections .sechead,#sections .slot'), id); };

export default { title: 'Abertura afinada: nada cortado no topo, bolsa sempre à vista, nomes certos e janela que nunca fica sem saída', timeout: 90000, async run(t) {
  const p = await t.open({ width: 390 }); p.setDefaultTimeout(8000);
  for (const width of [320, 360, 390]) {
    await p.setViewportSize({ width, height: 720 }); await p.waitForTimeout(120);
    t.ok(await p.evaluate(() => { const e = document.querySelector('header .state'); return e.scrollWidth <= e.clientWidth; }), width + ' px: o estado da gravação lê-se inteiro');
    t.ok(await inView(p, '#library-open'), width + ' px: a bolsa Nova coleção está à vista');
  }
  await p.setViewportSize({ width: 390, height: 720 });
  // The language button keeps its whole area, also the edge next to the hand of cards.
  const edge = await p.evaluate(() => { const r = document.getElementById('langbtn').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom - 1 }; });
  await p.mouse.click(edge.x, edge.y); await p.waitForTimeout(250); t.eq(await p.evaluate(() => [document.documentElement.lang.slice(0, 2), document.getElementById('viewer').hidden]), ['en', true], 'tocar na borda de EN muda a língua e não abre uma carta');
  await p.click('#langbtn'); await p.waitForFunction(() => document.documentElement.lang.startsWith('pt'));

  // Drawn cards in the hand: each number is read whole. Closing the card gives the keyboard back to the hand.
  await typeAdd(p, '5'); await typeAdd(p, '12'); await typeAdd(p, '88'); await waitOwned(p, { 5: 1, 12: 1, 88: 1 }); await p.waitForTimeout(300);
  if (await p.locator('#hand .hand-card img').count() === 0) t.eq(await p.$$eval('#hand .hand-card', (l) => l.map((c) => { const i = c.querySelector('i'); if (!i || getComputedStyle(i).visibility === 'hidden') return 'sem número';
    const r = i.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return c.contains(top) ? i.textContent : 'tapado'; })).then((l) => l.filter((x) => x === 'tapado')), [], 'nenhum número fica meio tapado no leque');
  await p.focus('#hand'); await p.keyboard.press('Enter'); await p.waitForSelector('#viewer:not([hidden])'); await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  t.eq(await p.evaluate(() => document.activeElement.id), 'hand', 'fechar a carta devolve o teclado ao leque');
  const reads = await p.evaluate(async () => { let n = 0; const get = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { if (k === 'colecoes-catalogos-v1') n++; return get.call(this, k); };
    document.dispatchEvent(new Event('collectibles-album-rendered')); document.dispatchEvent(new Event('collectibles-album-rendered')); Storage.prototype.getItem = get; return n; });
  t.eq(reads, 0, 'redesenhar o álbum não volta a ler os catálogos guardados');

  // Sticker albums are spoken of as stickers.
  await open(p, 'mundial26'); t.eq(await p.getAttribute('#hand', 'aria-label'), 'Os primeiros cromos a procurar', 'num álbum de cromos o leque fala de cromos');
  await typeAdd(p, 'POR 1'); await p.waitForFunction(() => document.querySelector('#hand .hand-card.have'));
  t.eq(await p.getAttribute('#hand', 'aria-label'), 'Os teus últimos cromos', 'e dos últimos que entraram'); await p.click('#langbtn'); await p.waitForFunction(() => document.documentElement.lang.startsWith('en'));
  t.eq(await p.getAttribute('#hand', 'aria-label'), 'Your latest stickers', 'também em inglês'); await p.click('#langbtn'); await p.waitForFunction(() => document.documentElement.lang.startsWith('pt'));

  // With more albums, the pocket stays in sight and the open album is brought into view on the shelf.
  await newAlbum(p, 'Liga dos Pinguins 2031', 120); await newAlbum(p, 'Taça das Focas 2032', 40); await newAlbum(p, 'Liga dos Ursos 2033', 60);
  t.ok(await inView(p, '#library-open'), 'com cinco álbuns a bolsa continua à vista'); t.ok(await inView(p, '#shelf [aria-current=true]'), 'e o álbum aberto vê-se na estante');
  // Changing another album in the window is followed by the shelf.
  await open(p, 'idolos'); await p.click('#colbtn'); const row = p.locator('#collist .colrow', { hasText: 'Liga dos Pinguins 2031' }); await row.locator('[data-edit]').click();
  await p.fill('#colname', 'Liga das Lontras 2032'); await p.fill('#colsize', '150'); await p.click('#colform [type=submit]'); await p.waitForFunction(() => /Lontras/.test(document.getElementById('collist').textContent)); await p.click('#colclose');
  t.match(await p.locator('#shelf').textContent(), /Liga das Lontras 2032[\s\S]*150/, 'a estante mostra o novo nome e tamanho'); t.ok(!/Pinguins/.test(await p.locator('#shelf').textContent()), 'sem o nome antigo');

  // A refused "Juntar à estante" leaves a way out, in words a collector can follow.
  await p.click('#library-open'); await p.fill('#library-query', 'World Cup 2026 Adrenalyn'); const card = p.locator('[data-library-entry=lib_paniniworldcupadrenalyn2026]'); await card.waitFor(); await card.locator('[data-library-action]').click(); await p.waitForSelector('#catconfirm');
  await p.evaluate(() => localStorage.setItem('colecoes-catalogos-v1', '[]')); await p.click('#catconfirm'); await p.waitForSelector('#catreview .err');
  t.ok(!/ficheiro/i.test(await p.textContent('#catreview .err')), 'a mensagem não fala de ficheiros a quem veio da biblioteca'); t.ok(await p.locator('#collist [data-pick]').first().isVisible(), 'e a estante volta a ver-se, com saída');
  await p.evaluate(() => localStorage.removeItem('colecoes-catalogos-v1')); await p.click('#colclose');

  // The administrator's door, all the way: a refused file is answered next to the chooser; a good one is reviewed and added.
  await p.goto(p.url().split('#')[0] + '#administrador'); await p.waitForURL((u) => !u.hash); await p.waitForSelector('#sections .slot'); await p.click('#colbtn'); await p.click('#catimport summary');
  await p.setInputFiles('#catfile', { name: 'partido.json', mimeType: 'application/json', buffer: Buffer.from('{ isto não é') }); await p.waitForSelector('#cols .err:not(:empty)'); await p.waitForTimeout(300);
  t.ok(await p.evaluate(() => { const e = [...document.querySelectorAll('#cols .err')].find((x) => x.textContent.trim()), r = e.getBoundingClientRect(), d = document.getElementById('cols').getBoundingClientRect(); return r.top >= d.top && r.bottom <= Math.min(d.bottom, innerHeight); }), 'o administrador vê a recusa do ficheiro sem ter de a procurar');
  await p.setInputFiles('#catfile', { name: 'liga.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(catalogue)) }); await p.waitForSelector('#catconfirm'); t.match(await p.textContent('#catreview'), /Liga Inventada 2098/, 'o administrador revê o ficheiro que escolheu');
  await Promise.all([p.waitForNavigation(), p.click('#catconfirm')]); await p.waitForSelector('.sechead'); t.eq(await p.textContent('#coltitle'), 'Liga Inventada 2098', 'e o álbum entra pela porta do administrador');

  // A phone on its side still shows where to write numbers.
  await open(p, 'idolos'); await p.setViewportSize({ width: 740, height: 360 }); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200);
  t.ok(await p.evaluate(() => document.getElementById('quickadd').getBoundingClientRect().top < document.querySelector('.dock').getBoundingClientRect().top), 'telemóvel deitado: a caixa dos números vê-se ao abrir');

  if (!SHARES) return;                              // someone else's collection is not "yours"
  const other = await t.open({ width: 390 }); await typeAdd(other, '7 40 41'); await waitOwned(other, { 7: 1, 40: 1, 41: 1 }); await openTool(other, 'share'); await other.click('#sharebtn'); await other.waitForSelector('#sharelink');
  const link = '#ver=' + (await other.inputValue('#sharelink')).split('#ver=')[1], v = await t.open({ width: 390 }); await v.goto(v.url().split('#')[0] + link); await v.waitForSelector('#viewbar:not([hidden])'); await v.waitForFunction(() => document.querySelector('#hand .hand-card.have'));
  t.eq(await v.getAttribute('#hand', 'aria-label'), 'Cartas desta coleção', 'a ver a coleção de outra pessoa, o leque não diz que é teu');
} };
