import { openTool, typeAdd, ownedOf } from './apoio/lib.mjs';

const registry = 'colecoes-catalogos-v1';
const definition = {
  schemaVersion: 1, id: 'cat_finishcase37', revision: 1,
  title: 'Álbum de exemplo 37', word: 'cromo', publisher: 'Editora inventada',
  season: 'Época de teste', edition: 'Edição inventada A', market: 'Mercado de teste',
  release: { precision: 'unknown', value: null },
  source: { label: 'Dados inventados para este teste', url: null, recordedOn: null },
  sections: [
    { id: 'alpha', name: 'Equipa A', kind: 'base' },
    { id: 'beta', name: 'Equipa B', kind: 'base' },
    { id: 'extras', name: 'Opcionais', kind: 'optional' },
  ],
  cards: [
    ...['00', 'POR 15', '37', 'AU-1'].map((code) => ({ code, section: 'alpha' })),
    ...['B 1', 'B 2'].map((code) => ({ code, section: 'beta' })),
    ...['X 1', 'X 2'].map((code) => ({ code, section: 'extras' })),
  ],
};
const store = 'colecao-' + definition.id;
const movesKey = store + '-moves', promisesKey = store + '-prometidas';
const quantities = { '00': 3, 'POR 15': 1, '37': 2, 'B 1': 1, 'X 1': 4 };
const promises = [{ who: 'Pessoa privada inventada', code: '00', n: 1 }, { who: 'Pessoa privada inventada', code: 'X 1', n: 2 }];
const move = (add) => [{ id: 'fixture-finish-37', type: 'typed', at: '2026-12-31T12:00:00.000Z', add, remove: {}, note: 'Invented test fixture', undone: false }];
const inventory = (page) => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => /-moves$|-prometidas$|-share$|^colecoes-catalogos-v1$|^colecoes-minhas$/.test(key))));
const sorted = (list) => [...list].sort();
const offeredCodes = (page) => page.locator('#tout [data-give]').evaluateAll((items) => items.map((item) => item.dataset.give));

function seededPhone(t, o = {}) {
  return t.open({ width: 390, noReady: !!o.noReady, init: {
    fn: ({ registry, definition, store, moves, promises, readBlocked }) => {
      localStorage.setItem(registry, JSON.stringify([definition]));
      localStorage.setItem('colecao-aberta', definition.id);
      localStorage.setItem(store + '-moves', typeof moves === 'string' ? moves : JSON.stringify(moves));
      localStorage.setItem(store + '-prometidas', JSON.stringify(promises));
      localStorage.setItem('collectibles.language.v1', 'pt');
      localStorage.setItem('idolos-album-share', 'PRIVATE-TEST-KEY-37');
      if (readBlocked) {
        const get = Storage.prototype.getItem;
        Storage.prototype.getItem = function (key) {
          if (key === store + '-moves') throw new DOMException('Test storage read unavailable', 'SecurityError');
          return get.call(this, key);
        };
      }
    },
    arg: { registry, definition, store, moves: o.moves ?? move(o.quantities ?? quantities), promises: o.promises ?? promises, readBlocked: !!o.readBlocked },
  } });
}

async function selectLanguage(page, language) {
  if (await page.locator('#finish-plan').evaluate((dialog) => dialog.open)) await page.click('#finish-close');
  await page.click('#community-open');
  await page.selectOption('#community-language', language);
  await page.click('#community-close');
  await page.click('#finish-open');
}

async function pastedNeeds(t, page, text, expected, label) {
  await openTool(page, 'pastebox');
  await page.fill('#friend', text);
  await page.waitForFunction(() => document.querySelector('#tout').textContent.trim().length > 0);
  t.eq(sorted(await offeredCodes(page)), sorted(expected), label);
  t.eq(await page.locator('#tout [data-get]').count(), 0, label + ': nenhuma repetida inventada na mensagem');
  t.ok(!(await page.textContent('#tout')).includes('Não são desta coleção'), label + ': título e contagens não viram códigos desconhecidos');
}

export default {
  title: 'Concluir: só leitura, códigos exatos em PT/EN, objetivos, promessas e dados indisponíveis',
  timeout: 120000,
  async run(t) {
    const page = await seededPhone(t);
    const before = await inventory(page);
    await page.click('#finish-open');
    t.eq(await page.locator('#finish-plan').evaluate((dialog) => dialog.open), true, 'abre a janela');
    t.eq(await page.textContent('#finish-title'), 'Concluir este álbum', 'abre em português');
    t.eq(await page.evaluate(() => document.activeElement.id), 'finish-close', 'o foco entra na janela');
    t.match(await page.textContent('#finish-edition'), /Edição inventada A.*Mercado de teste.*Revisão: 1/, 'a edição declarada é visível');
    t.eq(await page.textContent('#finish-missing-count'), '3', 'faltam três códigos distintos');
    t.eq(await page.textContent('#finish-available-count'), '3', 'três exemplares livres depois de prometer outros três');
    t.eq(await page.textContent('#finish-promised-count'), '3', 'as promessas aparecem à parte');
    t.match(await page.textContent('#finish-distinct-note'), /3 códigos diferentes/, 'distingue exemplares de códigos disponíveis');
    t.eq(await page.locator('#finish-progress').getAttribute('max'), '100', 'o progresso tem uma escala de 100');
    t.eq(await page.locator('#finish-progress').evaluate((progress) => progress.value), 62, '5 de 8 códigos, sem arredondar para cima');
    t.eq(await page.locator('#finish-nearest details').evaluateAll((items) => items.map((item) => item.dataset.finishSection)), ['alpha', 'beta', 'extras'], 'empates mantêm a ordem do catálogo');
    const fullPt = await page.inputValue('#finish-list');
    t.ok(!fullPt.includes('Pessoa privada') && !fullPt.includes('PRIVATE-TEST'), 'a lista não contém nomes de promessas nem chaves privadas');

    // A second invented collector has spare copies, including code 37 from the title.
    // Pasting the real displayed message must offer exactly the three missing codes.
    const partner = await seededPhone(t, { quantities: { '00': 2, 'POR 15': 2, '37': 2, 'AU-1': 2, 'B 2': 2, 'X 2': 2 }, promises: [] });
    const partnerBefore = await inventory(partner);
    await pastedNeeds(t, partner, fullPt, ['AU-1', 'B 2', 'X 2'], 'lista completa em português lida pela ferramenta de troca');

    // Exercise the clipboard button, verifying either the actual clipboard or its explicit manual fallback.
    try { await page.context().grantPermissions(['clipboard-read', 'clipboard-write']); } catch (_) {}
    await page.click('#finish-copy');
    await page.waitForFunction(() => document.querySelector('#finish-status').textContent.trim().length > 0);
    const copyStatus = await page.textContent('#finish-status');
    if (/Lista copiada/.test(copyStatus)) {
      t.eq(await page.evaluate(() => navigator.clipboard.readText()), fullPt, 'o botão põe a lista exata na área de transferência');
    } else {
      t.match(copyStatus, /Selecionámos a lista/, 'a recusa de permissão dá alternativa explícita');
      t.eq(await page.locator('#finish-list').evaluate((input) => [input.selectionStart, input.selectionEnd]), [0, fullPt.length], 'a alternativa seleciona a lista completa');
    }

    await page.click('#finish-base');
    t.eq(await page.textContent('#finish-missing-count'), '2', 'só a base exclui o código opcional em falta');
    t.eq(await page.textContent('#finish-available-count'), '2', 'só a base exclui também os exemplares opcionais');
    t.eq(await page.textContent('#finish-promised-count'), '1', 'só a base mostra a promessa desse objetivo');
    t.match(await page.textContent('#finish-distinct-note'), /2 códigos diferentes/, 'conta os códigos livres dentro do objetivo');
    const basePt = await page.inputValue('#finish-list');
    await pastedNeeds(t, partner, basePt, ['AU-1', 'B 2'], 'lista da base não oferece o opcional nem números do cabeçalho');
    t.eq(await inventory(page), before, 'abrir, ler, copiar e trocar de objetivo preserva o inventário byte a byte');
    t.eq(await inventory(partner), partnerBefore, 'ler as duas listas preserva o inventário de quem as recebe');

    await page.press('#finish-close', 'Escape');
    t.eq(await page.locator('#finish-plan').evaluate((dialog) => dialog.open), false, 'Escape fecha a janela');
    t.eq(await page.evaluate(() => document.activeElement.id), 'finish-open', 'Escape devolve o foco ao botão de origem');
    await selectLanguage(page, 'en');
    t.eq(await page.textContent('#finish-title'), 'Finish this album', 'a escolha inglesa da Comunidade chega ao plano');
    t.eq(await page.locator('#finish-plan').getAttribute('lang'), 'en', 'o idioma acessível também muda');
    t.match(await page.textContent('#finish-progress-text'), /4 of 6 codes/, 'mantém o objetivo e traduz a contagem');
    const baseEn = await page.inputValue('#finish-list');
    await pastedNeeds(t, partner, baseEn, ['AU-1', 'B 2'], 'lista inglesa da base lida pela ferramenta de troca');
    await page.click('#finish-all');
    const fullEn = await page.inputValue('#finish-list');
    await pastedNeeds(t, partner, fullEn, ['AU-1', 'B 2', 'X 2'], 'lista inglesa completa lida pela ferramenta de troca');
    t.eq(await inventory(page), before, 'mudar de idioma preserva as quantidades, catálogo e promessas');
    t.ok(await page.locator('#finish-plan').evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth + 1), 'a janela cabe nos 390 píxeis');

    await page.click('#finish-swap');
    t.eq(await page.locator('#finish-plan').evaluate((dialog) => dialog.open), false, 'abrir trocas fecha o plano');
    t.eq(await page.isVisible('#swapmode'), true, 'entra no modo de escolha de trocas existente');
    t.eq(await page.evaluate(() => document.activeElement.id), 'swapgo', 'o foco segue para o modo de troca');
    t.eq(sorted(await page.locator('.slot.spare').evaluateAll((items) => items.map((item) => item.dataset.code))), sorted(['00', '37', 'X 1']), 'só as repetidas livres são destacadas');
    t.eq(await inventory(page), before, 'entrar no modo de troca não entrega nem retira cromos');
    await page.click('#swapoff');
    await selectLanguage(page, 'pt');
    t.eq(await page.textContent('#finish-title'), 'Concluir este álbum', 'também regressa ao português');
    await page.click('#finish-close');

    // A large invented numbered set catches rounding 199/200 up to a false 100%.
    const almost = await t.open({ width: 390, init: { fn: () => {
      localStorage.setItem('colecoes-minhas', JSON.stringify([{ id: 'cfinish200', title: 'Números inventados', total: 200, word: 'cromo' }]));
      localStorage.setItem('colecao-aberta', 'cfinish200');
      localStorage.setItem('colecao-cfinish200-moves', JSON.stringify([{ id: 'almost-complete', type: 'typed', at: '2026-12-31T12:00:00.000Z', add: Object.fromEntries(Array.from({ length: 199 }, (_, i) => [String(i + 1), 1])), remove: {}, undone: false }]));
      localStorage.setItem('collectibles.language.v1', 'en');
    } } });
    await almost.click('#finish-open');
    t.eq(await almost.locator('#finish-progress').evaluate((progress) => progress.value), 99, '199/200 nunca aparece como 100%');
    t.eq(await almost.isVisible('#finish-complete'), false, 'sem mensagem de concluído antes do último código');
    t.eq(await almost.isVisible('#finish-nearest-section'), false, 'uma coleção com uma única secção não repete a lista de prioridades');
    await almost.click('#finish-close');
    await typeAdd(almost, '200');
    await almost.waitForFunction(() => JSON.parse(localStorage.getItem('colecao-cfinish200-moves')).some((entry) => entry.add?.['200'] === 1));
    await almost.click('#finish-open');
    t.eq(await almost.locator('#finish-progress').evaluate((progress) => progress.value), 100, '100% só depois de juntar o código que faltava');
    t.eq(await almost.isVisible('#finish-complete'), true, 'o objetivo concluído é reconhecido');
    const almostMoves = await almost.evaluate(() => JSON.parse(localStorage.getItem('colecao-cfinish200-moves')));
    t.eq(Object.keys(ownedOf(almostMoves)).length, 200, 'o plano não acrescentou qualquer exemplar extra');

    for (const [label, options, text] of [
      ['dados cortados', { moves: '[{estragado', noReady: true }, /danificados/],
      ['leitura indisponível', { readBlocked: true, noReady: true }, /não consegue guardar/],
    ]) {
      const unavailable = await seededPhone(t, options);
      await unavailable.waitForFunction((pattern) => new RegExp(pattern).test(document.querySelector('#live').textContent), text.source);
      await unavailable.click('#finish-open');
      t.eq(await unavailable.isVisible('#finish-problem'), true, label + ': explicação visível');
      t.eq(await unavailable.isVisible('#finish-content'), false, label + ': não mostra todas as cartas como em falta');
      t.eq(await unavailable.isEnabled('#finish-copy'), false, label + ': não permite copiar uma lista inventada');
      const stored = await unavailable.evaluate((key) => localStorage[key], movesKey);
      t.eq(stored, typeof options.moves === 'string' ? options.moves : JSON.stringify(move(quantities)), label + ': dados existentes não são substituídos');
    }
    t.note('Só coleções e pessoas inventadas; o servidor de teste bloqueia pedidos externos.');
  },
};
