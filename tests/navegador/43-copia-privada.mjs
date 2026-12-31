import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { startSite } from './apoio/server.mjs'; import { openTool, ownedOf } from './apoio/lib.mjs'; 
// Everything here is made up: names, pictures and keys. It checks the way a private copy is built and shown.
const REPO = fileURLToPath(new URL('../../', import.meta.url));
const build = (data, to) => execFileSync('python3', ['construir.py', '--privado', data, '--para', to], { cwd: REPO, stdio: 'pipe' }).toString();
const jpeg = (p, colour) => p.evaluate((colour) => { const c = document.createElement('canvas'); c.width = 143; c.height = 200; const g = c.getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, 143, 200); g.fillStyle = '#fff'; g.fillRect(50, 40, 43, 60); return c.toDataURL('image/jpeg', .8).split(',')[1]; }, colour);
const letters = (n) => 'Nome' + 'abcdefghijklmnopqrstu'[n].repeat(3);      // a made-up name for each number
const calm = (p) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished.catch(() => {}))).then(() => {}));     // colours fade in
const look = async (p, c) => { await calm(p); return p.$eval('.slot[data-code="' + c + '"]', (e) => { const i = e.querySelector('.front-media img'), on = i && !i.hidden && i.naturalWidth > 0; return { picture: !!on, faded: on ? getComputedStyle(i).filter === 'grayscale(1)' && Number(getComputedStyle(i).opacity) < .5 : null, drawn: !e.querySelector('.front-drawn')?.hidden, name: e.querySelector('.front-player')?.textContent || '' }; }); };
export default { title: 'Cópia privada: nomes e imagens próprios, as que faltam esbatidas, a que não tem imagem desenhada, e nada disto na edição pública', async run(t) {
  const helper = await t.open(), box = fs.mkdtempSync(path.join(os.tmpdir(), 'copia-privada-')), data = path.join(box, 'dados'), site = path.join(box, 'site');
  let served; try {
    const put = (name, x) => { fs.mkdirSync(path.dirname(path.join(data, name)), { recursive: true }); fs.writeFileSync(path.join(data, name), typeof x === 'string' ? x : Buffer.isBuffer(x) ? x : JSON.stringify(x)); };
    const cards = JSON.parse(fs.readFileSync(path.join(REPO, 'src/dados/idolos.json'), 'utf8')); for (const c in cards) cards[c] = { ...cards[c], file: c + '.jpg' }; delete cards['AU-9'].file; cards['5'].name = 'Jogador Inventado';
    put('config.json', { storeKey: 'album-de-teste', language: 'pt', photos: false }); put('cartas.json', cards); put('nomes.json', { POR: ['Emblema', ...Array.from({ length: 11 }, (_, i) => 'Inventado ' + letters(i + 2)), 'Equipa', ...Array.from({ length: 7 }, (_, i) => 'Outro ' + letters(i + 14))] });
    const red = await jpeg(helper, '#c01020'), blue = await jpeg(helper, '#1040c0'); for (const c in cards) if (cards[c].file) put('ficheiros/assets/idolos-fronts/' + c + '.jpg', Buffer.from(red, 'base64'));
    put('ficheiros/assets/wc26-bundles/POR.json', { schema: 'wc26.front-bundle/1', collection: 'mundial26', version: '2026-12-31', section: 'POR', images: Object.fromEntries(Array.from({ length: 20 }, (_, i) => ['POR ' + (i + 1), blue])) });
    let refused = ''; try { build(data, path.join(REPO, 'copia-privada-errada')); } catch (e) { refused = String(e.stderr); } t.match(refused, /nunca é escrita dentro/, 'recusa escrever dados privados dentro do repositório'); t.eq(fs.existsSync(path.join(REPO, 'copia-privada-errada')), false, 'e não deixa nada');
    const before = fs.readFileSync(path.join(REPO, 'app/index.html'), 'utf8'); build(data, site); t.eq(fs.readFileSync(path.join(REPO, 'app/index.html'), 'utf8') === before, true, 'a edição pública não muda'); t.eq(/Jogador Inventado|Inventado Nome/.test(before), false, 'nem leva os nomes');

    served = await startSite(site); const context = await helper.context().browser().newContext({ viewport: { width: 390, height: 800 }, locale: 'en-GB' }); const p = await context.newPage(); p.setDefaultTimeout(8000); await p.goto(served.url); await p.waitForSelector('.slot');
    t.match(await p.textContent('#updated'), /guardado neste telemóvel/, 'abre na língua escolhida para esta cópia, mesmo num telemóvel inglês');
    await p.fill('#quickadd', '5 6x2'); await p.press('#quickadd', 'Enter'); await p.waitForFunction(() => /Tenho/.test(document.querySelector('.slot[data-code="5"]').textContent)); await p.waitForFunction(() => [...document.querySelectorAll('.slot[data-code="5"] img,.slot[data-code="7"] img')].every((i) => i.naturalWidth > 0));
    t.eq(await look(p, 5), { picture: true, faded: false, drawn: false, name: 'Jogador Inventado' }, 'a que tens está a cores'); t.eq((await look(p, 7)).faded, true, 'a que falta está esbatida, com a cara à vista'); t.eq(await p.evaluate(() => Object.keys(localStorage).includes('album-de-teste-moves')), true, 'usa a chave desta cópia');
    await p.evaluate(() => { for (const h of document.querySelectorAll('.sechead[aria-expanded="false"]')) h.click(); }); await p.waitForSelector('.slot[data-code="AU-9"]'); const gap = await look(p, 'AU-9'); t.eq([gap.picture, gap.drawn], [false, true], 'a que não tem imagem é desenhada'); t.ok(gap.name, 'com o nome');
    await p.evaluate(() => document.querySelector('.slot[data-code="7"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))); await openTool(p, 'fullsave'); t.eq(await p.$$eval('.own-photos', (l) => l.some((e) => e.offsetParent)), false, 'não fala de fotografias próprias'); t.eq(await p.$eval('#vphoto', (e) => !e.offsetParent), true, 'nem as oferece');

    // A copy with photographs, brought to a page that does not use them: quantities come, photographs are named and left out.
    const photo = await jpeg(helper, '#20a020'), file = { format: 'colecoes-copia-completa', version: 1, at: new Date().toISOString(), collections: [{ id: 'idolos', title: 'Ídolos 2026-27', total: 314, word: 'carta', cards: 1, moves: [{ id: 'a', at: '2026-12-30T10:00:00.000Z', type: 'add', add: { 9: 1 } }], promises: [] }], photos: { idolos: { 9: photo } } };
    await p.setInputFiles('#fullfile', { name: 'c.txt', mimeType: 'text/plain', buffer: Buffer.from(JSON.stringify(file)) }); await p.waitForSelector('#fullgo'); t.match(await p.textContent('#fullout'), /1 fotografia: esta página não as usa/, 'diz que as fotografias ficam de fora'); await Promise.all([p.waitForNavigation(), p.click('#fullgo')]); await p.waitForSelector('.slot'); t.eq(ownedOf(JSON.parse(await p.evaluate(() => localStorage.getItem('album-de-teste-moves')))), { 9: 1 }, 'as quantidades vêm');

    // World Cup: names from the private data, pictures from one file per team, the missing ones faded.
    await p.evaluate(() => localStorage.setItem('colecao-aberta', 'mundial26')); await p.reload(); await p.waitForSelector('.sechead'); await p.fill('#quickadd', 'POR 15x2'); await p.press('#quickadd', 'Enter'); await p.waitForTimeout(500);
    await p.fill('#quickadd', 'outro ' + letters(15)); t.eq(await p.$$eval('#quickprev button', (l) => l.map((b) => b.dataset.see)), ['POR 15'], 'procurar pelo nome'); await p.fill('#quickadd', 'Portugal'); await p.press('#quickadd', 'Enter'); await p.waitForSelector('.slot[data-code="POR 15"]'); await p.waitForFunction(() => document.querySelector('.slot[data-code="POR 2"] img')?.naturalWidth > 0);
    t.eq([await look(p, 'POR 15'), await look(p, 'POR 2')], [{ picture: true, faded: false, drawn: false, name: 'Outro ' + letters(15) }, { picture: true, faded: true, drawn: false, name: 'Inventado ' + letters(2) }], 'a cores o que tens, esbatido o que falta');
    t.eq(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'nada sai da largura do ecrã');
    await p.fill('#quickadd', 'Brasil'); await p.press('#quickadd', 'Enter'); await p.waitForSelector('.slot[data-code="BRA 1"]'); t.eq((await look(p, 'BRA 1')).drawn, true, 'uma seleção sem imagens fica desenhada');
    await context.close();
  } finally { await served?.close(); fs.rmSync(box, { recursive: true, force: true }); }
} };
