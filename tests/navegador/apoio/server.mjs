// Local stand-in for Cloudflare Pages in "advanced mode".
//  - every request goes through site/_worker.js when the site has one (as on Pages);
//  - env.ASSETS serves the folder; an unknown path falls back to index.html with status 200,
//    as Pages does for a site with no 404.html (this is why a missing picture can come back as HTML);
//  - env.DB is an in-memory stand-in for the D1 statements the worker uses (see fakeD1).
// _headers is NOT applied here. Service workers are not exercised here either: the page only registers
// sw.js on https, so offline behaviour must be checked on a real https preview.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};

// Stand-in for D1. It knows exactly the statements site/_worker.js uses today. If you change the SQL in the worker,
// add the new statement here in the same change, or the tests that touch the API will fail loudly.
export function fakeD1() {
  const albums = new Map(); // id -> { data, updated }
  const log = [];
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  return {
    albums, log,
    prepare(sql) {
      const s = norm(sql);
      const stmt = (args) => ({
        async first() {
          log.push([s, args]);
          if (s === 'SELECT data, updated FROM albums WHERE id = ?') { const r = albums.get(args[0]); return r ? { ...r } : null; }
          throw new Error('fakeD1: statement not supported by the test stand-in: ' + s);
        },
        async run() {
          log.push([s, args]);
          if (s === 'INSERT INTO albums (id, data, updated) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated = excluded.updated') {
            albums.set(args[0], { data: args[1], updated: args[2] }); return { success: true, meta: { changes: 1 } };
          }
          throw new Error('fakeD1: statement not supported by the test stand-in: ' + s);
        },
        async all() { log.push([s, args]); throw new Error('fakeD1: statement not supported by the test stand-in: ' + s); },
      });
      return { bind: (...args) => stmt(args), ...stmt([]) };
    },
  };
}

export async function startSite(dir, opts = {}) {
  const root = path.resolve(dir);
  if (!fs.existsSync(path.join(root, 'index.html'))) throw new Error('no index.html in ' + root);
  const DB = opts.db || fakeD1();
  let worker = null;
  const wfile = path.join(root, '_worker.js');
  if (fs.existsSync(wfile) && !opts.noWorker) {
    // Import a private copy so each start sees the file as it is now (Node caches modules by URL).
    const tmpDir = path.join(HERE, '.tmp'); fs.mkdirSync(tmpDir, { recursive: true });
    const tmp = path.join(tmpDir, 'worker-' + crypto.createHash('sha256').update(fs.readFileSync(wfile)).digest('hex').slice(0, 16) + '.mjs');
    if (!fs.existsSync(tmp)) fs.copyFileSync(wfile, tmp);
    worker = (await import(pathToFileURL(tmp).href)).default;
  }
  const requests = [];
  const ASSETS = {
    async fetch(req) {
      const u = new URL(req.url);
      let p = decodeURIComponent(u.pathname);
      if (p.endsWith('/')) p += 'index.html';
      let file = path.normalize(path.join(root, p));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory() || ['_worker.js', '_headers'].includes(path.basename(file))) file = path.join(root, 'index.html');
      return new Response(fs.readFileSync(file), { status: 200, headers: { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' } });
    },
  };
  const server = http.createServer(async (rq, rs) => {
    try {
      const chunks = []; for await (const c of rq) chunks.push(c);
      const url = new URL(rq.url, 'http://' + rq.headers.host);
      const headers = new Headers(); for (const [k, v] of Object.entries(rq.headers)) if (typeof v === 'string' && !['connection', 'content-length', 'host', 'transfer-encoding'].includes(k)) headers.set(k, v);
      const init = { method: rq.method, headers };
      if (!['GET', 'HEAD'].includes(rq.method)) init.body = Buffer.concat(chunks);
      requests.push({ method: rq.method, path: url.pathname });
      if (opts.onRequest) { const early = await opts.onRequest({ method: rq.method, url, body: init.body }); if (early) { rs.writeHead(early.status || 500, early.headers || {}); rs.end(early.body || ''); return; } }
      const request = new Request(url, init);
      const res = worker ? await worker.fetch(request, { DB, ASSETS }) : await ASSETS.fetch(request);
      const out = {}; res.headers.forEach((v, k) => { out[k] = v; });
      rs.writeHead(res.status, out); rs.end(Buffer.from(await res.arrayBuffer()));
    } catch (e) {
      rs.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }); rs.end('test server error: ' + (e && e.stack || e));
    }
  });
  await new Promise((r) => server.listen(opts.port || 0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  return { url, db: DB, requests, hasWorker: !!worker, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }) };
}
