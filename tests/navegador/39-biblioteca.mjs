import { KEY, PREFS, ready } from './apoio/lib.mjs';

const registry = 'colecoes-catalogos-v1', choice = 'colecao-aberta';
const worldMoves = 'mundial-2026-album-moves', worldPromises = 'mundial-2026-album-prometidas';
const ownId = 'clibrary39', ownMoves = 'colecao-' + ownId + '-moves', ownPromises = 'colecao-' + ownId + '-prometidas';
const pendingIds = ['lib_toppsreddevils202627'], stitch = 'lib_paninistitch2024', efl = 'lib_paniniefl202627', axl = 'lib_paninififa365adrenalyn2027';
const readyIds = ['lib_paninififa365stickers2027', 'lib_paninifutebol202526', 'lib_paniniidolos202526', 'lib_paninififa365stickers2026', 'lib_toppspremierleague202627', 'lib_paniniwsl202627', 'lib_toppsweuro2025'];
const inPage = [...readyIds, efl, axl], READY = 37;                            // ready lists that come in the page; ready lists in all
const TOTAL = 96;                                                              // 12 in the page and 84 in the directory beside it
const move = (id, add) => JSON.stringify([{ id, type: 'typed', at: '2026-12-31T12:00:00.000Z', add, remove: {}, note: 'Invented holdings for browser test 39', undone: false }]);
const inventory = (page) => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => /-moves$|-prometidas$|^colecoes-catalogos-v1$|^colecoes-minhas$|^fixture-library-39-photo$/.test(key))));
const ids = (page) => page.locator('#library-list [data-library-entry]').evaluateAll((cards) => cards.map((card) => card.dataset.libraryEntry));
const isOpen = (page, id) => page.locator('#' + id).evaluate((dialog) => dialog.open);

async function openLibrary(page, from = 'library-open') {
  await page.click('#' + from);
  await page.waitForSelector('#library[open]');
  await page.waitForFunction((total) => document.querySelector('#library-count').textContent.startsWith(total + ' ') || document.querySelector('#library-query').value || document.querySelector('#library [aria-pressed="true"]:not([data-library-country="all"]):not([data-library-year="all"])'), TOTAL);
}
async function closeLibrary(page, escape = false) {
  if (escape) await page.press('#library-close', 'Escape'); else await page.click('#library-close');
  await page.waitForFunction(() => !document.querySelector('#library').open);
}
async function language(page, value) {
  await page.click('#community-open');
  await page.selectOption('#community-language', value);
  await page.waitForFunction((expected) => document.querySelector('#library-open').textContent === expected, value === 'en' ? 'New collection' : 'Nova coleção');
  await page.click('#community-close');
  await page.waitForFunction(() => !document.querySelector('#community').open);
}

export default {
  title: 'Biblioteca: as coleções reais do Reino Unido e de Portugal, escolha explícita, PT/EN e álbuns existentes intactos',
  timeout: 120000,
  async run(t) {
    const seed = {
      [KEY]: move('library-idolos-39', { '5': 3, '10': 1 }),
      [PREFS + '-prometidas']: JSON.stringify([{ who: 'Pessoa inventada A', code: '5', n: 1 }]),
      [worldMoves]: move('library-world-39', { 'POR 15': 3, '00': 1 }),
      [worldPromises]: JSON.stringify([{ who: 'Pessoa inventada B', code: 'POR 15', n: 1 }]),
      'colecoes-minhas': JSON.stringify([{ id: ownId, title: 'Álbum numerado inventado 39', total: 6, word: 'cromo' }]),
      [ownMoves]: move('library-own-39', { '1': 2, '3': 1 }),
      [ownPromises]: JSON.stringify([{ who: 'Pessoa inventada C', code: '1', n: 1 }]),
      [registry]: '[]', [choice]: 'idolos', 'collectibles.language.v1': 'pt',
      'fixture-library-39-photo': 'Invented personal-photo reference; preserve verbatim',
    };
    const page = await t.open({ width: 390, init: { fn: (values) => {
      // Reloading after Open album must not re-seed and conceal an accidental write.
      if (localStorage.getItem('fixture-library-39-seeded')) return;
      for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
      localStorage.setItem('fixture-library-39-seeded', 'yes');
    }, arg: seed } });
    const before = await inventory(page);
    t.eq(await page.textContent('#coltitle'), 'Ídolos 2026-27', 'o álbum guardado abre normalmente');

    await openLibrary(page);
    t.eq(await page.textContent('#library-title'), 'Biblioteca de coleções', 'a biblioteca abre em português pelo botão principal');
    t.eq(await page.evaluate(() => document.activeElement.id), 'library-close', 'o foco entra na janela');
    t.eq(await page.locator('#library-list [data-library-entry]').count(), 24, 'mostra 24 cartões de cada vez');
    for (let i = 0; i < 3; i++) await page.click('#library-more');
    const all = await ids(page);
    t.eq([all.length, new Set(all).size], [TOTAL, TOTAL], 'a biblioteca real tem todas as coleções, cada uma só uma vez');
    t.eq(await page.isVisible('#library-more'), false, 'no fim já não há mais para mostrar');
    const offered = await page.locator('#library [data-library-action="review_import"]').evaluateAll((buttons) => buttons.map((b) => b.closest('[data-library-entry]').dataset.libraryEntry));
    t.eq([inPage.every((id) => offered.includes(id)), offered.length, offered.includes(stitch)], [true, READY, false], 'só as coleções com a lista principal confirmada oferecem Adicionar');
    const shapes = await page.locator('#library-list [data-library-entry]').evaluateAll((cards) => [...new Set(cards.map((c) => [...c.children].map((x) => x.className || x.tagName).join(' ')))]);
    t.eq(shapes.length, 1, 'todos os cartões têm a mesma forma');
    t.eq(await page.locator('#library [data-library-action="open_builtin"]').count(), 2, 'só os dois álbuns incluídos oferecem Abrir');
    for (const id of pendingIds) {
      const card = page.locator('[data-library-entry="' + id + '"]');
      t.eq(await card.count(), 1, id + ': entrada real presente');
      t.eq(await card.locator('[data-library-action]').count(), 0, id + ': não instala uma lista incompleta');
      t.match(await card.textContent(), /Edição por confirmar/, id + ': não inventa uma edição');
      t.match(await card.textContent(), /Mercado por confirmar/, id + ': não infere o mercado pela língua');
      t.match(await card.textContent(), /Lista em preparação/, id + ': mostra que a lista está pendente');
      await card.locator('summary').click();
      t.eq(await card.locator('details').evaluate((details) => details.open), true, id + ': os detalhes podem ser consultados');
      t.ok(await card.locator('a').evaluateAll((links) => links.length > 0 && links.every((link) => link.protocol === 'https:' && link.rel.includes('noopener') && link.rel.includes('noreferrer'))), id + ': fonte HTTPS explícita, sem a visitar neste teste');
    }
    for (const [id, total] of [[stitch, /192.*186/s]]) {
      const card = page.locator('[data-library-entry="' + id + '"]');
      t.eq(await card.locator('[data-library-action]').count(), 0, id + ': não instala uma lista por confirmar');
      t.match(await card.textContent(), /Lista em preparação/, id + ': mostra que a lista está pendente');
      t.match(await card.textContent(), total, id + ': diz quantos cromos indicam as fontes');
    }
    t.match(await page.textContent('[data-library-entry="' + efl + '"]'), /Coleção principal pronta; extras por confirmar[\s\S]*Ainda por confirmar[\s\S]*772.*789.*788/, 'a EFL pode começar já e diz o que falta confirmar');
    t.eq(await inventory(page), before, 'abrir e consultar todas as fontes mantém registos, quantidades e prometidas byte a byte');
    t.eq(await page.evaluate((key) => localStorage.getItem(key), choice), 'idolos', 'consultar não muda o álbum escolhido');

    await page.fill('#library-query', '2027 Adrenalyn');
    t.eq(await ids(page), [axl], 'a pesquisa filtra os registos existentes');
    await page.fill('#library-query', pendingIds[0].slice(4, 9));
    t.match(await page.textContent('[data-library-entry="' + pendingIds[0] + '"]'), /Anunciada[\s\S]*27.*2027/, 'a coleção só anunciada diz que é anunciada e conserva o dia e o ano publicados');
    await page.fill('#library-query', '');
    await page.click('#library-ready');
    { while (await page.isVisible('#library-more')) await page.click('#library-more'); const shown = await ids(page), wanted = ['lib_idolos202627', 'lib_mundial2026', ...inPage]; t.eq([wanted.filter((id) => !shown.includes(id)), await page.locator('#library-list [data-library-entry]:not(:has([data-library-action]))').count()], [[], 0], 'Só as prontas mostra os álbuns incluídos e as listas completas, e só coleções que se podem abrir ou juntar'); }
    t.eq((await ids(page)).includes(pendingIds[0]), false, 'e deixa de fora a que espera pela lista');
    await page.click('#library-countries [data-library-country="PT"]');
    t.ok((await ids(page)).includes('lib_paninifutebol202526') && !(await ids(page)).includes('lib_toppspremierleague202627'), 'Portugal mostra só o que se vende em Portugal');
    await page.click('#library-countries [data-library-country="GB"]');
    t.ok((await ids(page)).includes('lib_toppspremierleague202627') && !(await ids(page)).includes('lib_paninifutebol202526'), 'Reino Unido mostra só o que se vende no Reino Unido');
    await page.click('#library-countries [data-library-country="all"]');
    t.match(await page.textContent('[data-library-entry="lib_idolos202627"]'), /314 códigos/, 'Ídolos mantém os 314 códigos atuais');
    t.match(await page.textContent('[data-library-entry="lib_mundial2026"]'), /980 códigos/, 'Mundial mantém os 980 códigos atuais');
    t.eq(await inventory(page), before, 'pesquisar e mudar filtros não grava nenhum catálogo nem inventário');
    await closeLibrary(page);
    t.eq(await page.evaluate(() => document.activeElement.id), 'library-open', 'fechar devolve o foco ao botão principal');
    t.eq(await page.isVisible('#quickadd'), true, 'o álbum normal volta a estar visível');
    t.eq(await page.isEnabled('#quickadd'), true, 'a caixa normal continua utilizável');

    await page.click('#colbtn');
    await page.waitForSelector('#cols[open]');
    t.eq(await page.locator('#collist [data-pick]').evaluateAll((buttons) => buttons.map((button) => button.dataset.pick)), ['idolos', 'mundial26', ownId], 'Os meus álbuns só contém os álbuns que já existiam');
    await openLibrary(page, 'library-from-cols');
    t.eq(await isOpen(page, 'cols'), false, 'abrir a biblioteca fecha a janela dos meus álbuns');
    t.eq(await isOpen(page, 'library'), true, 'a biblioteca também abre a partir dos meus álbuns');
    await closeLibrary(page, true);
    t.eq(await page.evaluate(() => document.activeElement.id), 'colbtn', 'Escape regressa ao botão de álbuns visível');
    t.eq(await inventory(page), before, 'entrar pelos meus álbuns e sair com Escape não muda nada guardado');

    await language(page, 'en');
    await openLibrary(page);
    await page.click('#library-ready');
    t.eq(await page.textContent('#library-title'), 'Collection library', 'a preferência inglesa existente chega à biblioteca');
    t.eq(await page.locator('#library').getAttribute('lang'), 'en', 'o idioma acessível também muda');
    for (const id of pendingIds) {
      const text = await page.textContent('[data-library-entry="' + id + '"]');
      t.match(text, /Checklist pending/, id + ': estado inglês');
      t.match(text, /Edition unconfirmed/, id + ': edição continua por confirmar');
      t.match(text, /Market unconfirmed/, id + ': inglês não transforma o mercado em Reino Unido');
    }
    t.match(await page.textContent('[data-library-entry="' + axl + '"]'), /Date unconfirmed/, axl + ': não inventa uma data para um produto já lançado');
    t.match(await page.textContent('[data-library-entry="' + pendingIds[0] + '"]'), /27 Jan 2027/, 'a data inglesa mantém a mesma precisão');
    for (let i = 0; i < 3; i++) if (await page.isVisible('#library-more')) await page.click('#library-more');
    t.eq(await page.locator('#library [data-library-action="review_import"]').count(), READY, 'mudar de idioma não torna uma lista pendente instalável');
    t.ok(await page.locator('#library').evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth + 1), 'a biblioteca cabe nos 390 píxeis');
    t.eq(await inventory(page), before, 'mudar de idioma só muda a preferência, nunca os álbuns');

    await Promise.all([page.waitForNavigation(), page.click('[data-library-entry="lib_mundial2026"] [data-library-action="open_builtin"]')]);
    await page.waitForSelector('#sections .sechead.team');
    await page.waitForFunction(() => document.querySelector('#coltitle').textContent === 'World Cup 2026' && /saved on this phone/.test(document.querySelector('#updated').textContent));
    t.eq(await page.evaluate((key) => localStorage.getItem(key), choice), 'mundial26', 'Abrir usa a escolha de coleção existente');
    t.eq(await inventory(page), before, 'abrir o Mundial conserva os três inventários e todas as prometidas');
    t.eq(await page.evaluate((key) => localStorage.getItem(key), registry), '[]', 'abrir um álbum incluído não o importa como catálogo novo');
    t.eq(await isOpen(page, 'library'), false, 'depois de abrir vê-se o álbum normal');

    await openLibrary(page);
    await Promise.all([page.waitForNavigation(), page.click('[data-library-entry="lib_idolos202627"] [data-library-action="open_builtin"]')]);
    await ready(page);
    t.eq(await page.textContent('#coltitle'), 'Ídolos 2026-27', 'também se regressa ao Ídolos pelo catálogo');
    t.eq(await inventory(page), before, 'ida e volta deixa os registos exatamente iguais');
    await language(page, 'pt'); await openLibrary(page);
    t.eq(await page.textContent('#library-title'), 'Biblioteca de coleções', 'a biblioteca também regressa ao português');
    await closeLibrary(page);
    t.eq(await page.isEnabled('#quickadd'), true, 'o fluxo termina no álbum normal utilizável');
    t.eq(await page.evaluate(() => document.body.classList.contains('library-is-open')), false, 'não deixa o álbum preso ao estado de janela aberta');
    t.eq(await inventory(page), before, 'a verificação completa não acrescenta coleções nem altera quantidades, reservas ou a referência de fotografia');
    t.note('Usa as entradas reais da biblioteca; só os movimentos, as pessoas e o álbum numerado guardado são inventados. Não modifica o catálogo publicado nem visita fontes externas.');
  },
};
