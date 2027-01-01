import { typeAdd, waitOwned, moves } from './apoio/lib.mjs';
// The app opens like a collector's shelf: latest cards, album covers, an empty pocket for the next one.
// Files are imported only by an administrator, and events have their own place.
const seen = (p, s) => p.locator(s).first().isVisible();
const PDF = 'https://www.panini.co.uk/media/paniniFiles/005461_FIFA_WC_2026_Checklist_all_1.pdf';

export default { title: 'Estante: últimas cartas, capas dos álbuns, importar só para administrador e comunidade à parte', async run(t) {
  const p = await t.open({ width: 390 }); p.setDefaultTimeout(8000);
  t.eq(await p.locator('#hand .hand-card').count(), 3, 'três cartas no topo, mesmo num álbum vazio');
  t.eq(await p.locator('#hand .hand-card.have').count(), 0, 'e esbatidas, porque ainda faltam');
  t.eq(await p.$$eval('#shelf [data-shelf]', (l) => l.map((x) => x.dataset.shelf)), ['idolos', 'mundial26'], 'os dois álbuns na estante');
  t.eq(await p.locator('#shelf [aria-current=true]').getAttribute('data-shelf'), 'idolos', 'o álbum aberto está marcado');
  await typeAdd(p, '5'); await typeAdd(p, '12'); await typeAdd(p, '88 5'); await waitOwned(p, { 5: 2, 12: 1, 88: 1 });
  t.eq(await p.$$eval('#hand .hand-card.have', (l) => l.map((x) => x.dataset.hand)), ['5', '88', '12'], 'as últimas que entraram, a mais recente à frente, sem repetir');
  t.match(await p.locator('#shelf [data-shelf=idolos]').textContent(), /3 de 314/, 'a estante acompanha o álbum');
  const kept = JSON.stringify(await moves(p)); await p.click('#hand'); await p.waitForSelector('#viewer:not([hidden])'); t.match(await p.textContent('#vcap'), /5/, 'tocar no leque mostra a carta'); await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  t.eq(JSON.stringify(await moves(p)), kept, 'e não muda nada');

  // The shelf window: covers only. No files, no events.
  await p.click('#colbtn'); t.eq(await p.locator('#collist [data-pick]').count(), 2, 'as capas dos dois álbuns'); t.ok(await seen(p, '#library-from-cols'), 'e uma bolsa vazia para o próximo');
  t.eq([await seen(p, '#catimport'), await p.locator('#cols :text-matches("Importar|eventos|JSON", "i") >> visible=true').count()], [false, 0], 'sem importar e sem eventos');
  await p.click('#colclose'); t.ok(await seen(p, '#community-open'), 'a comunidade tem o seu botão'); await p.waitForTimeout(250);

  // Adding an album reads like a collection, not like a file.
  await p.click('#library-open'); await p.fill('#library-query', 'World Cup 2026 Adrenalyn'); const card = p.locator('[data-library-entry=lib_paniniworldcupadrenalyn2026]'); await card.waitFor();
  await card.locator('summary').click(); t.eq(await card.locator('a[href="' + PDF + '"]').count(), 1, 'a lista oficial em PDF, para quem a quiser abrir');
  await card.locator('[data-library-action]').click(); await p.waitForSelector('#catconfirm');
  t.match(await p.locator('#catreview .sum').first().textContent(), /630 cartas.*314 extras/, 'quantas cartas tem');
  t.eq([await seen(p, '#collist'), await seen(p, '#catimport'), await seen(p, '#catreview .catmeta')], [false, false, false], 'só a coleção: a ficha técnica está recolhida');
  await p.click('#catcancel'); await p.waitForTimeout(300); t.eq(await p.evaluate(() => [document.getElementById('library').open, document.getElementById('cols').open, localStorage.getItem('colecoes-catalogos-v1')]), [true, false, null], '"Agora não" volta à biblioteca, sem juntar nada');
  await card.locator('[data-library-action]').click(); await Promise.all([p.waitForNavigation(), p.click('#catconfirm')]); await p.waitForSelector('#sections .sechead');
  t.eq(await p.$$eval('#shelf [data-shelf]', (l) => l.length), 3, 'o novo álbum está na estante'); t.eq(await p.locator('#catalogue-info a').getAttribute('href'), PDF, 'com a lista oficial a um toque');
  t.match((await p.textContent('#catalogue-info')).trim(), /^630 de base \+ 314 opcionais · Lista oficial \(PDF\)$/, 'e sem texto técnico'); t.ok(await p.locator('.sechead').count() > 40, 'a mesma estrutura de secções e cromos');
  await p.click('#shelf [data-shelf=idolos]'); await p.waitForFunction(() => document.getElementById('coltitle').textContent === 'Ídolos 2026-27' && document.querySelector('#sections .slot')); await waitOwned(p, { 5: 2, 12: 1, 88: 1 });

  // The administrator's door: opened by an address, closed by a button. It only affects this phone.
  await p.goto(p.url().split('#')[0] + '#administrador'); await p.waitForURL((u) => !u.hash); await p.waitForSelector('#sections .slot'); t.ok(!p.url().includes('administrador'), 'o endereço fica limpo');
  await p.click('#colbtn'); t.ok(await seen(p, '#catimport'), 'o administrador vê Importar'); await p.click('#adminoff'); t.ok(!(await seen(p, '#catimport')), 'e pode fechar essa porta');
  await p.reload(); await p.waitForSelector('#sections .slot'); await p.click('#colbtn'); t.ok(!(await seen(p, '#catimport')), 'que fica fechada'); await p.click('#colclose');

  for (const width of [320, 390, 768]) { await p.setViewportSize({ width, height: 720 }); await p.waitForTimeout(150); t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ' px: nada sai do ecrã'); }
  await p.setViewportSize({ width: 390, height: 664 }); await p.evaluate(() => scrollTo(0, 0)); t.ok(await p.evaluate(() => { const r = document.querySelector('#sections .slot').getBoundingClientRect(); return r.top + 60 < document.querySelector('.dock').getBoundingClientRect().top; }), 'os cromos veem-se logo, sem deslizar, num iPhone');
} };
