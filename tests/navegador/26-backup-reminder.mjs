import { KEY, typeAdd, waitOwned, domTap, openTool, owned, moves } from './apoio/lib.mjs';
const DAY = 86400000;
const seed = (n) => [{ type: 'cards', add: Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i + 1), 1])), remove: {}, note: '', id: 'seed1', at: '2026-12-20T10:00:00.000Z', undone: false }];
export default {
  title: 'Lembrete da cópia de segurança: só ao abrir, só quando faz falta, desaparece ao enviar, nunca mexe no álbum',
  async run(t) {
    const p = await t.open({ width: 360, height: 740 });
    const shown = () => p.isVisible('#nag'), text = async () => (await p.textContent('#nagtext')).trim();
    const again = async () => { await p.reload(); await p.waitForFunction(() => /de 314/.test(document.getElementById('count').textContent)); await p.waitForTimeout(400); };
    t.ok(!(await shown()), 'an empty album shows nothing');
    await p.evaluate(([k, m]) => localStorage.setItem(k, JSON.stringify(m)), [KEY, seed(30)]); await again();
    t.ok(await shown(), 'an album with cards and no copy yet: shown on opening');
    t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling');
    t.ok(await p.$eval('#nag', (x) => x.getBoundingClientRect().height <= 60), 'one slim line');
    // sending: the link holds the whole album, also cards tapped a moment ago
    await p.evaluate(() => document.getElementById('nagwa').addEventListener('click', (e) => { window.sent = document.getElementById('nagwa').href; e.preventDefault(); }));
    await domTap(p, 40); await p.click('#nagwa');
    const sent = decodeURIComponent(await p.evaluate(() => window.sent));
    t.match(sent, /wa\.me.*cópia: .*\b30 40$/, 'the message is the backup line with the last tap in it (' + sent.slice(-60) + ')');
    await p.waitForFunction(() => document.getElementById('nag').hidden, null, { timeout: 1500 }).catch(() => {});
    t.ok(!(await shown()), 'the line goes away after sending');
    await waitOwned(p, { ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, 1])), 40: 1 }); const saved = await moves(p);
    await again(); t.ok(!(await shown()), 'nothing changed since the copy: not shown');
    await typeAdd(p, '50 51 52'); await p.waitForTimeout(900); t.ok(!(await shown()), 'it never appears while cards are being added');
    await again(); t.ok(!(await shown()), 'three new cards, same day: not shown');
    await p.evaluate(([k, d]) => { const c = JSON.parse(localStorage.getItem(k)); c.at -= 8 * d; localStorage.setItem(k, JSON.stringify(c)); }, [KEY + '-copy', DAY]); await again();
    t.ok(await shown(), 'three new cards, eight days later: shown'); t.match(await text(), /^3 mudanças/, 'it says how many');
    await p.click('#nagx'); t.ok(!(await shown()), '× closes it'); await again(); t.ok(!(await shown()), 'and it stays closed for a few days');
    await typeAdd(p, '1x20'); await p.waitForTimeout(900);
    await p.evaluate(([k, d]) => { const c = JSON.parse(localStorage.getItem(k)); c.at = Date.now(); c.later = Date.now() - 4 * d; localStorage.setItem(k, JSON.stringify(c)); }, [KEY + '-copy', DAY]); await again();
    t.match(await text(), /^23 mudanças/, 'twenty or more changes: shown even on the same day');
    await openTool(p, 'history'); await p.context().grantPermissions(['clipboard-write', 'clipboard-read']).catch(() => {}); await p.click('#bkcopy'); await p.waitForTimeout(300);
    t.ok(!(await shown()), 'copying the line in Histórico counts as a copy');
    t.eq((await moves(p)).slice(0, saved.length), saved, 'the reminder never changes the saved album');
    await p.evaluate((k) => localStorage.setItem(k, '{broken'), KEY + '-copy'); await again();
    t.eq((await owned(p))['1'], 21, 'a damaged reminder record does not disturb the album');
    const v = await t.open({ hash: '#ver=' + '0'.repeat(24) }); t.ok(!(await v.isVisible('#nag')), 'not shown on the phone that only follows');
  },
};
