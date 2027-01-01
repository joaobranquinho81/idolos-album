#!/usr/bin/env node
// Runs the browser tests against app/.
//   node tests/navegador/apoio/run.mjs                 every test against app/
//   node tests/navegador/apoio/run.mjs --site=../copy  against another folder (for example one made with --partilha)
//   node tests/navegador/apoio/run.mjs --only=03,11    only tests whose file name starts with these
//   node tests/navegador/apoio/run.mjs --fast          skip tests marked slow
// Exit code 0 = every test passed.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { startSite } from './server.mjs';
import { SITE, SHARES, pw, canon, ready } from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(HERE, '..');
const arg = (name, dflt) => { const a = process.argv.find((x) => x === '--' + name || x.startsWith('--' + name + '=')); return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : true) : dflt; };
const siteDir = path.resolve(SITE);
const testsDir = APP;
const only = arg('only', '') ? String(arg('only')).split(',') : null;
const fast = !!arg('fast', false);

const browser = await pw.chromium.launch();
// Most tests start inside the album, as after one tap on the entrance. A test about the entrance itself says `home: true`.
let wantsHome = false; const plainContext = browser.newContext.bind(browser);
browser.newContext = async (...a) => { const c = await plainContext(...a); if (!wantsHome) await c.addInitScript(() => { try { sessionStorage.setItem('collectibles.entered.v1', '1'); } catch (e) {} }); return c; };
const results = [];
const files = fs.readdirSync(testsDir).filter((f) => /^\d+.*\.mjs$/.test(f)).sort();
for (const f of files) {
  if (only && !only.some((o) => f.startsWith(o))) continue;
  const mod = (await import(pathToFileURL(path.join(testsDir, f)).href)).default;
  if (mod.sharing && !SHARES) { results.push({ file: f, title: mod.title, status: 'SKIP', fails: [], ms: 0 }); console.log('SKIP  ' + f + ' (this copy has no sharing)'); continue; }
  if (fast && mod.slow) { results.push({ file: f, title: mod.title, status: 'SKIP', fails: [], ms: 0 }); console.log('SKIP  ' + f + ' — ' + mod.title + ' (slow)'); continue; }
  wantsHome = !!mod.home;
  const fails = []; const pageErrors = []; const closers = []; let site = null;
  const t = {
    siteDir, appDir: APP,
    fixture: (name) => path.join(APP, 'fixtures', name),
    // Starts (once per test) the local stand-in for the hosting and returns { url, db, requests }.
    async site(opts) { if (!site) { site = await startSite(siteDir, opts); closers.push(() => site.close()); } return site; },
    // Opens the app as a new phone (a fresh browser profile). Pass { context } to open a second tab on the same phone.
    async open(o = {}) {
      const s = await t.site(o.siteOpts);
      let context = o.context;
      if (!context) {
        context = await browser.newContext({ viewport: { width: o.width || 412, height: o.height || 915 }, hasTouch: !!o.touch, deviceScaleFactor: o.dpr || 1, locale: o.locale || 'pt-PT' });
        closers.push(() => context.close().catch(() => {}));
        // Nothing outside the local server is ever reached.
        await context.route((u) => !u.href.startsWith(s.url) && /^https?:/.test(u.protocol), (r) => r.abort());
        if (o.init) await context.addInitScript(o.init.fn, o.init.arg);
      }
      const page = await context.newPage();
      page.on('pageerror', (e) => pageErrors.push(String(e && e.message || e).slice(0, 300)));
      if (o.clock) await page.clock.install({ time: new Date('2026-12-30T10:00:00Z') });
      await page.goto(s.url + (o.path || '') + (o.hash || ''));
      if (!o.noReady) await ready(page);
      return page;
    },
    api: async (p, init) => { const s = await t.site(); return fetch(s.url + p.replace(/^\//, ''), init); },
    ok(cond, label) { if (!cond) fails.push(label); return !!cond; },
    eq(actual, expected, label) { const a = canon(actual), e = canon(expected); if (a !== e) fails.push(label + '\n      expected ' + e.slice(0, 700) + '\n      actual   ' + a.slice(0, 700)); return a === e; },
    match(actual, re, label) { if (!re.test(String(actual))) fails.push(label + '\n      expected to match ' + re + '\n      actual   ' + JSON.stringify(String(actual)).slice(0, 400)); return re.test(String(actual)); },
    note(msg) { console.log('      · ' + msg); },
    allowPageErrors: false,
  };
  const started = Date.now(); let timer;
  try {
    await Promise.race([mod.run(t), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('test timed out')), mod.timeout || (mod.slow ? 300000 : 120000)); })]);
  } catch (e) { fails.push('exception: ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n      ')); }
  clearTimeout(timer);
  for (const c of closers.reverse()) await c().catch(() => {});
  if (!t.allowPageErrors) for (const e of pageErrors) fails.push('page error: ' + e);
  const failed = fails.length > 0;
  const status = failed ? 'FAIL' : 'PASS';
  results.push({ file: f, title: mod.title, status, fails, ms: Date.now() - started });
  console.log(status.padEnd(5) + ' ' + f + ' — ' + mod.title + ' (' + ((Date.now() - started) / 1000).toFixed(1) + ' s)' + (failed ? '\n      ' + fails.join('\n      ') : ''));
}
await browser.close();
const count = (s) => results.filter((r) => r.status === s).length;
const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(siteDir, 'index.html'))).digest('hex');
const bad = count('FAIL') + count('XPASS');
const summary = { site: siteDir, indexSha256: sha, pass: count('PASS'), fail: count('FAIL'), xfail: count('XFAIL'), xpass: count('XPASS'), skip: count('SKIP'), ok: bad === 0 };
console.log('\nSUMMARY ' + JSON.stringify(summary));
if (arg('json', '')) fs.writeFileSync(path.resolve(process.cwd(), String(arg('json'))), JSON.stringify({ summary, results }, null, 1));
process.exit(bad === 0 ? 0 : 1);
