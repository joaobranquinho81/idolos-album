import crypto from 'node:crypto';

const KEY1 = 'k'.repeat(43);
const idOf = (key) => crypto.createHash('sha256').update('idolos:' + key).digest('hex').slice(0, 24);
const put = (t, key, body, headers = {}) => t.api('v1/album/' + key, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });

export default {
  title: 'Serviço de partilha: quem tem só o link não consegue escrever; entradas inválidas são recusadas',
  async run(t) {
    const site = await t.site();
    t.ok(site.hasWorker, 'the site has its _worker.js');
    let r = await t.api('v1/album/' + '0'.repeat(24));
    t.eq([r.status, await r.json()], [404, { error: 'not found' }], 'unknown id: 404');
    r = await t.api('v1/album/zz');
    t.eq(r.status, 400, 'malformed id: 400');
    r = await put(t, KEY1, { owned: { 5: 2, 'AU-1': 1, '9P': 3 } });
    const body = await r.json();
    t.eq([r.status, body.id], [200, idOf(KEY1)], 'the owner key writes, and the read id is derived from the key');
    r = await t.api('v1/album/' + idOf(KEY1));
    t.eq([r.status, (await r.json()).owned], [200, { 5: 2, 'AU-1': 1, '9P': 3 }], 'the read id returns the saved quantities');
    t.match(r.headers.get('cache-control') || '', /no-store/, 'answers are not cached');
    r = await put(t, idOf(KEY1), { owned: { 1: 1 } });
    t.eq(r.status, 400, 'the read-only id cannot be used to write');
    r = await put(t, KEY1, { owned: { 1: 1 } }, { Origin: 'https://example.invalid' });
    t.eq(r.status, 403, 'a write coming from another site is refused');
    for (const [label, owned] of [['bad card code', { '<img>': 1 }], ['zero quantity', { 5: 0 }], ['quantity 100', { 5: 100 }], ['fraction', { 5: 1.5 }], ['text quantity', { 5: '2' }], ['negative', { 5: -1 }]]) {
      r = await put(t, KEY1, { owned });
      t.eq(r.status, 400, label + ' is refused');
    }
    r = await put(t, KEY1, { owned: Object.fromEntries(Array.from({ length: 1001 }, (_, i) => ['X' + i, 1])) });
    t.eq(r.status, 400, 'more than 1000 different cards is refused');
    r = await put(t, KEY1, '{"owned":{"5":1},"pad":"' + 'a'.repeat(21000) + '"}');
    t.eq(r.status, 413, 'an oversized body is refused');
    r = await put(t, KEY1, '{not json');
    t.eq(r.status, 400, 'a body that is not JSON is refused');
    r = await put(t, 'short', { owned: {} });
    t.eq(r.status, 400, 'a key that is too short is refused');
    r = await t.api('v1/album/' + KEY1, { method: 'DELETE' });
    t.eq(r.status, 405, 'other methods are refused');
    r = await t.api('v1/other');
    t.eq(r.status, 404, 'other /v1 paths do not exist');
    r = await t.api('v1/album/' + idOf(KEY1));
    t.eq((await r.json()).owned, { 5: 2, 'AU-1': 1, '9P': 3 }, 'none of the refused writes changed the saved copy');
    r = await t.api('index.html');
    t.match(await r.text(), /<title>/, 'everything that is not /v1/ is the site itself');
  },
};
