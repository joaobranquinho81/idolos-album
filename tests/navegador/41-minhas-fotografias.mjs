import { hold, openTool } from './apoio/lib.mjs';
const MK = 'mundial-2026-album-moves';
// A made-up "photo": a red sticker with a blue middle on a dark table.
export const picture = async (p, w = 900, h = 1200, colour = '#d01020') => Buffer.from(await p.evaluate(([w, h, colour]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#222'; g.fillRect(0, 0, w, h); g.fillStyle = colour; g.fillRect(w * .2, h * .2, w * .6, h * .6); g.fillStyle = '#1030d0'; g.fillRect(w * .45, h * .45, w * .1, h * .1); return c.toDataURL('image/png').split(',')[1]; }, [w, h, colour]), 'base64');
export const choose = (p, buffer) => p.setInputFiles('#vfile', { name: 'cromo.png', mimeType: 'image/png', buffer });
export const photoIn = (p, c) => p.evaluate((c) => { const i = document.querySelector('.slot[data-code="' + c + '"] img'); return i && !i.hidden && i.src.startsWith('blob:') ? [i.naturalWidth, i.naturalHeight].join('x') : ''; }, c);
export const waitPhoto = (p, c) => p.waitForFunction((c) => { const i = document.querySelector('.slot[data-code="' + c + '"] img'); return i && i.src.startsWith('blob:') && i.naturalWidth > 0; }, c, { timeout: 6000 }).then(() => true, () => false);
export const openWorld = async (p) => { await p.evaluate(() => localStorage.setItem('colecao-aberta', 'mundial26')); await p.reload(); await p.waitForSelector('.sechead'); };
export const openPortugal = async (p) => { await p.fill('#quickadd', 'Portugal'); await p.press('#quickadd', 'Enter'); await p.waitForSelector('.slot[data-code="POR 5"]'); };
const colour = (p) => p.evaluate(() => [...document.getElementById('vcrop').getContext('2d').getImageData(20, 20, 1, 1).data].slice(0, 3).map((v) => (v > 128 ? 1 : 0)).join(''));
export default { title: 'As minhas fotografias: ajustar, guardar só no telemóvel, passar ao seguinte e tirar, sem mexer na coleção', async run(t) {
  const p = await t.open(); const sent = []; p.on('request', (r) => { if (r.method() !== 'GET' && r.method() !== 'HEAD') sent.push(r.url()); });
  p.setDefaultTimeout(6000);
  if (/photos: false/.test(await p.content())) { await hold(p, '5'); t.eq([await p.isVisible('#vphoto'), await p.isVisible('#vunphoto')], [false, false], 'nesta cópia as fotografias próprias estão desligadas'); return; }
  await openWorld(p); await p.fill('#quickadd', 'POR 5x2 6 9'); await p.press('#quickadd', 'Enter'); await p.waitForTimeout(500); await openPortugal(p);
  const before = await p.evaluate((k) => localStorage.getItem(k), MK);
  await hold(p, 'POR 5'); t.match(await p.textContent('#vphoto'), /Pôr a minha fotografia/, 'a janela oferece a fotografia'); t.eq(await p.isVisible('#vunphoto'), false, 'ainda não há nada para tirar');
  const img = await picture(p); await choose(p, img); await p.waitForSelector('#vcrop'); t.eq(await colour(p), '000', 'primeiro vê-se a mesa à volta do cromo');
  await p.click('#vcancel'); t.eq([await p.isVisible('#vcrop'), await photoIn(p, 'POR 5')], [false, ''], 'cancelar não guarda nada');
  await choose(p, img); await p.waitForSelector('#vcrop');
  await p.$eval('#vzoom', (x) => { x.value = 200; x.dispatchEvent(new Event('input', { bubbles: true })); }); t.eq(await colour(p), '100', 'com o zoom o cromo enche o quadro');
  const b = await p.locator('#vcrop').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2, drag = async (x, y) => { await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + x, cy + y, { steps: 4 }); await p.mouse.up(); };
  await drag(120, 160); t.eq(await colour(p), '000', 'arrastar move a fotografia'); await drag(-120, -160);
  await p.click('#vkeep'); t.ok(await waitPhoto(p, 'POR 5'), 'a fotografia aparece no álbum'); t.eq(await photoIn(p, 'POR 5'), '430x600', 'cortada ao tamanho da carta');
  t.ok(await p.isVisible('.slot[data-code="POR 5"] .front-code'), 'o número continua à vista com a fotografia'); t.match(await p.textContent('#vphoto'), /Mudar/, 'agora dá para mudar');
  const size = p.viewportSize(); await p.setViewportSize({ width: 360, height: 540 }); t.eq(await p.evaluate(() => ['vimg', 'vplus', 'vnext', 'vphoto', 'vunphoto', 'vclose'].filter((i) => { const r = document.getElementById(i).getBoundingClientRect(); return !r.height || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth; })), [], 'num ecrã baixo tudo continua à vista'); await p.setViewportSize(size);
  t.match(await p.textContent('#vnext'), /POR 6/, 'oferece o cromo seguinte que tens sem fotografia'); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#vnext')]); await fc.setFiles({ name: 'b.png', mimeType: 'image/png', buffer: await picture(p, 1200, 900) }); await p.waitForSelector('#vcrop'); t.match(await p.textContent('#vcap'), /POR 6/, 'já no cromo seguinte');
  await p.click('#vturn'); await p.click('#vkeep'); t.ok(await waitPhoto(p, 'POR 6'), 'uma fotografia deitada também serve'); t.match(await p.textContent('#vnext'), /POR 9/, 'e segue');
  await p.click('#vclose'); t.eq(await p.evaluate((k) => localStorage.getItem(k), MK), before, 'quantidades e histórico não mudam');
  await p.reload(); await p.waitForSelector('.slot[data-code="POR 5"]'); t.ok(await waitPhoto(p, 'POR 5') && await waitPhoto(p, 'POR 6'), 'continuam depois de fechar'); t.eq(await photoIn(p, 'POR 9'), '', 'as outras continuam desenhadas');
  await p.evaluate(() => localStorage.setItem('colecao-aberta', 'idolos')); await p.reload(); await p.waitForSelector('.slot[data-code="5"]'); await p.waitForTimeout(400); t.eq(await p.$$eval('.slot img[src^="blob:"]', (l) => l.length), 0, 'no Ídolos não aparece nenhuma');
  await openWorld(p); await p.waitForSelector('.slot[data-code="POR 5"]'); await waitPhoto(p, 'POR 5');
  await hold(p, 'POR 5'); await p.click('#vunphoto'); await p.waitForTimeout(300); t.eq([await photoIn(p, 'POR 5'), await p.isVisible('#vnone')], ['', true], 'tirar volta à carta desenhada'); await p.reload(); await p.waitForSelector('.slot[data-code="POR 6"]'); t.ok(await waitPhoto(p, 'POR 6'), 'a outra fica'); t.eq(await photoIn(p, 'POR 5'), '', 'e a tirada não volta');
  await hold(p, 'POR 9'); await choose(p, Buffer.from('isto não é uma imagem')); await p.waitForTimeout(400); t.match(await p.textContent('#vstat'), /Não foi possível abrir/, 'um ficheiro errado é explicado'); t.eq(await p.isVisible('#vcrop'), false, 'sem ajuste');
  t.eq(sent, [], 'nada sai do telemóvel');
} };
