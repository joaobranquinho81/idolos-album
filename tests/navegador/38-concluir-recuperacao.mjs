import { domTap, openTool, ownedOf } from './apoio/lib.mjs';

// Invented collection; faults affect this test's storage keys only.
const collection = { id: 'cfinishreview38', title: 'Euro 24', total: 30, word: 'cromo' };
const key = 'colecao-' + collection.id + '-moves';
const pk = 'colecao-' + collection.id + '-prometidas';
const initialMoves = [{ id: 'fixture-review38', type: 'typed', at: '2026-12-31T12:00:00.000Z', add: { '7': 4 }, remove: {}, undone: false }];
const validPromises = [{ who: 'Pessoa inventada', code: '7', n: 2 }];
const rawInventory = (page) => page.evaluate(([key, pk]) => ({ moves: localStorage[key], promises: localStorage[pk] ?? null }), [key, pk]);

function phone(t, { raw = JSON.stringify(validPromises), blocked = false, moves = initialMoves } = {}) {
  return t.open({ width: 390, init: {
    fn: ({ collection, key, pk, moves, raw, blocked }) => {
      if (!localStorage.getItem('finish-review38-seeded')) {
        localStorage.setItem('colecoes-minhas', JSON.stringify([collection]));
        localStorage.setItem('colecao-aberta', collection.id);
        localStorage.setItem(key, JSON.stringify(moves));
        if (raw !== null) localStorage.setItem(pk, raw);
        localStorage.setItem('collectibles.language.v1', 'pt');
        localStorage.setItem('finish-review38-seeded', 'yes');
      }
      if (blocked) {
        const get = Storage.prototype.getItem;
        Storage.prototype.getItem = function (k) {
          if (k === pk) throw new DOMException('Test reservation read unavailable', 'SecurityError');
          return get.call(this, k);
        };
      }
    },
    arg: { collection, key, pk, moves, raw, blocked },
  } });
}

export default {
  title: 'Concluir: a recuperação limpa o aviso; promessas ilegíveis não viram repetidas livres',
  timeout: 120000,
  async run(t) {
    const saving = await phone(t);
    const promisesBefore = (await rawInventory(saving)).promises;
    await saving.evaluate((k) => {
      const set = Storage.prototype.setItem;
      window.__review38AllowSave = false;
      Storage.prototype.setItem = function (key, value) {
        if (key === k && !window.__review38AllowSave) throw new DOMException('Test no space', 'QuotaExceededError');
        return set.call(this, key, value);
      };
    }, key);
    await domTap(saving, '8');
    await saving.click('#finish-open');
    await saving.waitForFunction(() => /não ficaram guardadas/.test(document.querySelector('#finish-pending').textContent));
    t.eq(await saving.isVisible('#finish-pending'), true, 'o plano aberto mostra a falha de gravação');
    t.eq(ownedOf(JSON.parse((await rawInventory(saving)).moves)), { '7': 4 }, 'a primeira tentativa não inventa uma gravação');
    // No close, scope click or unrelated render: only the existing automatic retry runs.
    await saving.evaluate(() => { window.__review38AllowSave = true; });
    await saving.waitForFunction(() => document.querySelector('#updated').textContent === 'guardado neste telemóvel');
    await saving.waitForFunction(() => document.querySelector('#finish-pending').hidden);
    t.eq(await saving.locator('#finish-plan').evaluate((dialog) => dialog.open), true, 'o plano ficou aberto durante a recuperação');
    t.eq(await saving.isVisible('#finish-pending'), false, 'o aviso desaparece logo que a gravação recupera');
    const recovered = JSON.parse((await rawInventory(saving)).moves);
    t.eq(ownedOf(recovered), { '7': 4, '8': 1 }, 'a carta pendente fica guardada uma vez');
    t.eq(recovered.filter((entry) => entry.add?.['8'] === 1).length, 1, 'não há dois movimentos para o mesmo toque');
    t.eq((await rawInventory(saving)).promises, promisesBefore, 'a recuperação não altera promessas');

    for (const [label, options] of [
      ['JSON cortado', { raw: '{broken' }],
      ['objeto em vez de lista', { raw: '{}' }],
      ['null em vez de lista', { raw: 'null' }],
      ['quantidade inválida', { raw: JSON.stringify([{ who: 'Pessoa inventada', code: '7', n: '2' }]) }],
      ['código estranho', { raw: JSON.stringify([{ who: 'Pessoa inventada', code: '999', n: 2 }]) }],
      ['leitura recusada', { blocked: true }],
    ]) {
      const page = await phone(t, options);
      const before = await rawInventory(page);
      t.eq(await page.locator('.slot[data-code="7"]').count(), 1, label + ': o álbum continua a abrir');
      await page.click('#finish-open');
      t.eq(await page.isVisible('#finish-problem'), true, label + ': explica a indisponibilidade');
      t.match(await page.textContent('#finish-problem'), /prometid/i, label + ': identifica o problema das promessas');
      t.eq(await page.isVisible('#finish-content'), false, label + ': não afirma que todas as repetidas estão livres');
      t.eq(await page.isEnabled('#finish-copy'), false, label + ': o plano indisponível não permite copiar');
      await page.click('#finish-close');
      await openTool(page, 'promised');
      await page.fill('#pcodes', '7');
      await page.fill('#pwho', 'Outra pessoa');
      await page.click('#pform button');
      await page.waitForFunction(() => /Não foi possível ler/.test(document.querySelector('#pmsg').textContent));
      t.eq(await rawInventory(page), before, label + ': a nova promessa não substitui dados ilegíveis');
      await openTool(page, 'swapper');
      await page.fill('#dgive', '7'); await page.fill('#dget', '8'); await page.click('#doswap');
      t.match(await page.textContent('#swapout'), /Não foi possível ler as cartas prometidas/, label + ': recusa antes da entrega física');
      t.eq(await page.locator('#swapout .tile').count(), 0, label + ': não mostra cartas para entregar');
      t.eq(await page.locator('#swapyes').count(), 0, label + ': não há confirmação de entrega disponível');
      t.eq(await rawInventory(page), before, label + ': a recusa deixa os movimentos e promessas iguais');
    }

    for (const raw of [null, '[]']) {
      const page = await phone(t, { raw });
      const before = await rawInventory(page);
      await page.click('#finish-open');
      t.eq(await page.isVisible('#finish-problem'), false, 'ausência real de promessas é um estado válido');
      t.eq(await page.textContent('#finish-available-count'), '3', 'sem promessas há três exemplares livres');
      t.eq(await page.textContent('#finish-promised-count'), '0', 'uma lista vazia legível permite afirmar zero');
      t.eq(await rawInventory(page), before, 'abrir o plano não cria uma chave de promessas');
    }

    const live = await phone(t);
    const writer = await t.open({ context: live.context() });
    await live.click('#finish-open');
    t.eq(await live.textContent('#finish-available-count'), '1', 'estado inicial desconta duas promessas');
    t.match(await live.textContent('#finish-distinct-note'), /1 código diferente\./, 'um código usa o singular');
    await writer.evaluate((pk) => localStorage.setItem(pk, '{broken'), pk);
    await live.waitForFunction(() => !document.querySelector('#finish-problem').hidden);
    t.eq(await live.isVisible('#finish-content'), false, 'uma alteração noutro separador invalida o plano aberto');
    await writer.evaluate(([pk, promises]) => localStorage.setItem(pk, JSON.stringify(promises)), [pk, validPromises]);
    await live.waitForFunction(() => document.querySelector('#finish-problem').hidden && !document.querySelector('#finish-content').hidden);
    t.eq(await live.textContent('#finish-available-count'), '1', 'restaurar dados legíveis recupera a disponibilidade correta');
    t.eq(await live.textContent('#finish-promised-count'), '2', 'as duas promessas voltam sem multiplicação');
    t.eq((await rawInventory(live)).moves, JSON.stringify(initialMoves), 'os eventos de armazenamento não alteraram movimentos');

    const handover = await phone(t, { raw: '[]' });
    await openTool(handover, 'swapper');
    await handover.fill('#dgive', '7'); await handover.fill('#dget', '8'); await handover.click('#doswap');
    t.eq(await handover.locator('#swapout .tile').count(), 2, 'promessas legíveis deixam rever a entrega');
    await handover.evaluate((pk) => localStorage.setItem(pk, '{broken after handover review'), pk);
    const failedHandover = await rawInventory(handover);
    for (const tile of await handover.$$('#swapout .tile')) await tile.click();
    await handover.click('#swapyes');
    await handover.waitForFunction(() => /Não foi possível ler as cartas prometidas/.test(document.querySelector('#swapout').textContent));
    t.match(await handover.textContent('#swapout'), /disponibilidade para troca está por confirmar/, 'a confirmação explica a falha real das promessas');
    t.ok(!/pode faltar espaço/.test(await handover.textContent('#swapout')), 'a falha de leitura não se apresenta como falta de espaço');
    t.eq(await handover.locator('#qr3').count(), 0, 'a troca recusada não cria um recibo');
    t.eq(await rawInventory(handover), failedHandover, 'uma falha depois da revisão não altera o inventário nem substitui promessas');

    const sender = await phone(t, { raw: '[]' });
    const receiver = await phone(t, { raw: '[]', moves: [] });
    const receiverBefore = await rawInventory(receiver);
    await openTool(receiver, 'pastebox');
    await receiver.fill('#friend', await sender.inputValue('#swap'));
    await receiver.waitForFunction(() => document.querySelector('#tout').textContent.trim().length > 0);
    t.eq(await receiver.locator('#tout [data-get]').evaluateAll((nodes) => nodes.map((node) => node.dataset.get)), ['7'], 'o título Euro 24 não acrescenta a repetida 24 à mensagem normal');
    await sender.click('#finish-open');
    await receiver.fill('#friend', 'Olá!\n' + await sender.inputValue('#finish-list'));
    t.eq(await receiver.locator('#tout [data-get]').count(), 0, 'uma saudação antes da lista em falta não inventa a repetida 24');
    t.eq(await rawInventory(receiver), receiverBefore, 'ler as duas mensagens não altera o inventário de quem recebe');
    t.note('Coleção e pessoas inventadas. As falhas de leitura/gravação são limitadas às chaves deste teste.');
  },
};
