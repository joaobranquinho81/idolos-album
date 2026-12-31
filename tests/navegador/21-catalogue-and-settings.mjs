import fs from 'node:fs';
import path from 'node:path';
import { ALL } from './apoio/lib.mjs';

export default {
  title: 'Catálogo e definições fixas: 314 códigos, sem imagens de cartas, chaves de gravação inalteradas',
  async run(t) {
    const html = fs.readFileSync(path.join(t.siteDir, 'index.html'), 'utf8');
    t.match(html, /storeKey: "idolos-album"/, 'the collection key never changes: albums already on phones depend on it');
    t.match(html, /id: "idolos", title: "Ídolos 2026-27"[^}]*mark: "IDOLOS-TROCA"/, 'the swap receipt marker is unchanged');
    const m = html.match(/const IDOLOS_CARDS = Object\.freeze\((\{.*?\})\);/s);
    if (!t.ok(!!m, 'the card list is present')) return;
    const fronts = JSON.parse(m[1]);
    t.eq(Object.keys(fronts).slice().sort(), ALL.slice().sort(), 'the card list has exactly the 314 album codes');
    t.eq(Object.values(fronts).filter((f) => f.file || !f.name), [], 'every card has a name and none refers to a picture');
    t.eq(fs.existsSync(path.join(t.siteDir, 'assets')), false, 'the app ships no card pictures');
    const p = await t.open();
    const info = await p.evaluate(() => ({ lang: document.documentElement.lang, manifest: document.querySelector('link[rel=manifest]')?.getAttribute('href'), tiles: document.querySelectorAll('#sections .slot').length }));
    t.eq(info, { lang: 'pt-PT', manifest: 'manifest.webmanifest', tiles: 314 }, 'page language, manifest link and 314 cards');
  },
};
