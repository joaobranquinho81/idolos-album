// The library shows collections by year and by country, with every choice in sight and no list to open.
const cards = (p) => p.locator('#library-list [data-library-entry]'), headings = (p) => p.locator('#library-list .library-year').evaluateAll((x) => x.map((h) => h.dataset.libraryYearTitle));
const chips = (p, id) => p.locator('#' + id + ' .library-chip').evaluateAll((x) => x.map((b) => [b.dataset.libraryCountry || b.dataset.libraryYear, b.textContent, b.getAttribute('aria-pressed')]));
const count = async (p) => Number((await p.textContent('#library-count')).split(' ')[0]);
const texts = (p) => cards(p).evaluateAll((x) => x.map((c) => c.querySelector('.library-publisher').textContent));
const open = async (p) => { await p.click('#library-open'); await p.waitForFunction(() => /^96 /.test(document.getElementById('library-count').textContent)); };
const all = async (p) => { while (await p.isVisible('#library-more')) await p.click('#library-more'); };
const saved = (p) => p.evaluate(() => JSON.stringify(Object.entries({ ...localStorage }).sort()));

export default { title: 'Biblioteca por ano e por país: escolhas à vista, sem lista pendente, e consultar não grava nada', async run(t) {
  const p = await t.open({ width: 390 }); p.setDefaultTimeout(8000); const before = await saved(p);
  await open(p);
  t.eq(await p.locator('#library select').count(), 0, 'já não há nenhuma lista pendente na biblioteca');
  t.eq(await chips(p, 'library-countries'), [['all', 'Todos', 'true'], ['PT', 'Portugal', 'false'], ['GB', 'Reino Unido', 'false']], 'os países estão à vista, com Todos escolhido');
  const years = await chips(p, 'library-years');
  t.eq(years[0], ['all', 'Todos', 'true'], 'os anos começam em Todos');
  t.eq(years.slice(1, 4).map((y) => y[0]), ['2027', '2026', '2025'], 'depois vêm os anos, do mais recente para o mais antigo');
  t.eq(years.at(-1), ['none', 'Sem ano indicado', 'false'], 'as coleções sem ano ficam no fim');
  t.eq((await headings(p))[0], '2027', 'a lista abre no ano mais recente');
  t.match(await p.textContent('#library-list .library-year'), /2027\s*\d+ coleç/, 'cada ano diz quantas coleções tem');
  t.eq(await cards(p).count(), 24, 'continua a desenhar 24 de cada vez');
  await all(p);
  t.eq([await cards(p).count(), await headings(p)], [96, years.slice(1).map((y) => y[0])], 'todas as coleções aparecem uma vez, debaixo do seu ano');
  const totals = await p.evaluate(() => { const out = []; for (const x of document.getElementById('library-list').children) { if (x.dataset.libraryYearTitle) out.push([parseInt(x.querySelector('span').textContent, 10), 0]); else if (x.dataset.libraryEntry) out.at(-1)[1]++; } return out; });
  t.eq([totals.filter(([said, drawn]) => said !== drawn), totals.reduce((n, [said]) => n + said, 0)], [[], 96], 'o número de cada ano é o das coleções que lá estão, e somam as 96');
  t.eq(await p.locator('#library-list .library-year').first().evaluate((h) => getComputedStyle(h).position), 'sticky', 'o ano fica à vista enquanto as suas coleções passam');
  t.ok(await p.evaluate(() => { const list = document.getElementById('library-list'); let year = null; for (const x of list.children) { if (x.dataset.libraryYearTitle) year = x.dataset.libraryYearTitle; else if (x.dataset.libraryEntry && year === null) return false; } return true; }), 'nenhuma coleção fica fora de um ano');
  t.match(await p.textContent('[data-library-entry="lib_idolos202627"] .library-publisher'), /^Portugal.*2026.27/, 'cada cartão começa pelo país e diz a época');

  await p.click('#library-countries [data-library-country="PT"]'); const pt = await count(p); await all(p);
  t.ok(pt > 0 && pt < 96 && (await texts(p)).every((x) => /Portugal/.test(x)), 'Portugal mostra só o que se vende em Portugal: ' + pt);
  t.eq((await chips(p, 'library-countries')).map((c) => c[2]), ['false', 'true', 'false'], 'o país escolhido fica marcado');
  t.ok((await chips(p, 'library-years')).some((y) => y[0] === '2013'), 'os anos acompanham o país: Portugal tem coleções de 2013');
  // The year row follows the choice: a year far to the right stays in sight, and so does "Todos" when the year gives way to a country without it.
  const yearSeen = () => p.evaluate(() => { const rail = document.getElementById('library-years'), on = rail.querySelector('[aria-pressed="true"]'), a = on.getBoundingClientRect(), b = rail.getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1; });
  await p.click('#library-years [data-library-year="2013"]'); t.ok(await yearSeen(), 'o ano escolhido ao fundo da fila continua à vista');
  await p.click('#library-countries [data-library-country="GB"]'); t.eq([(await chips(p, 'library-years')).filter((y) => y[2] === 'true').map((y) => y[0]), await yearSeen()], [['all'], true], 'quando o país não tem esse ano, Todos fica escolhido e à vista');
  const gb = await count(p); await all(p);
  t.ok(gb > 0 && gb < 96 && (await texts(p)).every((x) => /Reino Unido/.test(x)), 'Reino Unido mostra só o que se vende no Reino Unido: ' + gb);
  t.ok(!(await chips(p, 'library-years')).some((y) => y[0] === '2013'), 'e os anos sem coleções nesse país desaparecem');
  await p.click('#library-years [data-library-year="2026"]'); const gb26 = await count(p);
  t.eq([await headings(p), (await chips(p, 'library-years')).filter((y) => y[2] === 'true').map((y) => y[0])], [['2026'], ['2026']], 'escolher um ano mostra só esse ano');
  t.ok(gb26 > 0 && gb26 < gb && (await texts(p)).every((x) => /2026|2025\/26/.test(x) && /Reino Unido/.test(x)), 'ano e país juntam-se: ' + gb26);
  await p.click('#library-ready'); const ready = await count(p);
  t.ok(ready > 0 && ready < gb26 && await p.getAttribute('#library-ready', 'aria-pressed') === 'true', 'Só as prontas reduz a lista: ' + ready);
  t.eq(await p.locator('#library-list [data-library-entry] [data-library-action]').count(), await cards(p).count(), 'e todas as que ficam se podem abrir ou juntar');
  await p.fill('#library-query', 'adrenalyn'); const found = await count(p); t.ok(found >= 1 && (await cards(p).allTextContents()).every((x) => /adrenalyn/i.test(x)), 'a procura junta-se às escolhas');
  await p.fill('#library-query', 'xyz não existe'); t.match(await p.textContent('#library-list'), /outro país ou outro ano/, 'sem resultados, diz o que experimentar');
  t.eq([(await chips(p, 'library-years')).filter((y) => y[2] === 'true').map((y) => y[0]), (await chips(p, 'library-years')).length > 3], [['2026'], true], 'e um engano na procura não apaga o ano escolhido');
  await p.fill('#library-query', 'adrenalyn'); t.eq([await count(p), await headings(p)], [found, ['2026']], 'corrigida a procura, a lista volta ao mesmo ano');
  await p.fill('#library-query', ''); await p.click('#library-ready'); t.eq([await count(p), await headings(p)], [gb26, ['2026']], 'e tirar Só as prontas também não muda o ano'); await p.click('#library-years [data-library-year="all"]'); await p.click('#library-countries [data-library-country="all"]');
  t.eq(await count(p), 96, 'Todos volta a mostrar as 96');
  t.eq(await saved(p), before, 'consultar, procurar e escolher país e ano não grava nada');

  // Small screen, keyboard and English.
  for (const width of [320, 430]) {
    await p.setViewportSize({ width, height: 700 });
    t.ok(await p.evaluate(() => { const d = document.getElementById('library'); return d.scrollWidth <= d.clientWidth && document.documentElement.scrollWidth <= innerWidth; }), 'sem deslocação para o lado a ' + width + ' px');
    t.ok(await p.locator('#library .library-chip').evaluateAll((x) => x.every((b) => b.getBoundingClientRect().height >= 40)), 'cada escolha tem pelo menos 40 px de altura a ' + width + ' px');
    t.ok(await p.locator('#library-countries .library-chip').evaluateAll((x) => x.every((b) => { const r = b.getBoundingClientRect(), box = b.parentElement.getBoundingClientRect(); return r.left >= box.left - 1 && r.right <= Math.min(box.right, innerWidth) + 1; })), 'os três países veem-se inteiros a ' + width + ' px');
    t.ok(await p.evaluate(() => { const i = document.getElementById('library-query'), s = getComputedStyle(i), c = document.createElement('canvas').getContext('2d'); c.font = s.font; return c.measureText(i.placeholder).width <= i.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); }), 'a sugestão da procura lê-se inteira a ' + width + ' px');
  }
  await p.setViewportSize({ width: 360, height: 700 }); t.ok(await p.evaluate(() => document.getElementById('library-country-label').getBoundingClientRect().width > 10), 'a 360 px as palavras País e Ano estão à vista');
  await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(100);
  t.ok(await p.evaluate(() => { const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number), lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
    const chip = lum(rgb(getComputedStyle(document.querySelector('#library-countries [aria-pressed="true"]')).backgroundColor)), back = lum(rgb(getComputedStyle(document.getElementById('library')).backgroundColor)), ratio = (Math.max(chip, back) + 0.05) / (Math.min(chip, back) + 0.05); return ratio >= 4.5; }), 'no escuro, a escolha destaca-se bem do fundo');
  await p.emulateMedia({ colorScheme: 'light' });
  await p.setViewportSize({ width: 390, height: 780 });
  await p.focus('#library-countries [data-library-country="PT"]'); await p.keyboard.press('Enter');
  t.eq([(await chips(p, 'library-countries'))[1][2], await p.evaluate(() => document.activeElement?.dataset.libraryCountry || document.activeElement?.tagName)], ['true', 'PT'], 'o teclado escolhe um país e o foco fica nele');
  await p.focus('#library-years [data-library-year="2026"]'); await p.keyboard.press('Enter');
  t.eq(await p.evaluate(() => document.activeElement?.dataset.libraryYear || document.activeElement?.tagName), '2026', 'e o mesmo com um ano'); await p.click('#library-years [data-library-year="all"]');
  await p.click('#library-countries [data-library-country="all"]');
  await p.click('#library-close'); await p.click('#community-open'); await p.selectOption('#community-language', 'en'); await p.click('#community-close'); await open(p);
  t.eq([(await chips(p, 'library-countries')).map((c) => c[1]), await p.textContent('#library-ready'), await p.textContent('#library-country-label'), await p.textContent('#library-year-label')], [['All', 'Portugal', 'United Kingdom'], 'Ready only', 'Country', 'Year'], 'em inglês, as escolhas estão em inglês');
  t.match(await p.textContent('#library-list .library-year'), /2027\s*\d+ collections/, 'e os anos também');
  await p.setViewportSize({ width: 320, height: 700 }); t.ok(await p.locator('#library-countries .library-chip').evaluateAll((x) => x.every((b) => { const r = b.getBoundingClientRect(), box = b.parentElement.getBoundingClientRect(); return r.left >= box.left - 1 && r.right <= Math.min(box.right, innerWidth) + 1; })), 'em inglês os três países também se veem inteiros a 320 px'); await p.setViewportSize({ width: 390, height: 780 });
  await p.click('#library-close'); await p.click('#community-open'); await p.selectOption('#community-language', 'pt'); await p.click('#community-close');

  // "Not now" comes back to the same country and year.
  await open(p); await p.click('#library-countries [data-library-country="GB"]'); await p.click('#library-years [data-library-year="2026"]'); await p.click('#library-ready');
  const first = await p.locator('#library-list [data-library-action="review_import"]').first().evaluate((b) => b.closest('[data-library-entry]').dataset.libraryEntry), chosen = async () => [(await chips(p, 'library-countries')).filter((c) => c[2] === 'true').map((c) => c[0]), (await chips(p, 'library-years')).filter((c) => c[2] === 'true').map((c) => c[0])];
  await p.click(`[data-library-entry="${first}"] [data-library-action="review_import"]`); await p.waitForSelector('#catcancel'); await p.click('#catcancel'); await p.waitForSelector('#library[open]');
  t.eq([await chosen(), await p.getAttribute('#library-ready', 'aria-pressed')], [[['GB'], ['2026']], 'true'], 'Agora não volta à biblioteca no mesmo país e ano, ainda com Só as prontas');
} };
