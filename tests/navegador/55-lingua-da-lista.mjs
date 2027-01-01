// The list to send is written in one language, whole: also on a phone in English that used the first releases,
// which saved "pt" in the preferences without anybody choosing it.
import { PREFS, KEY } from './apoio/lib.mjs';
const MOVES = JSON.stringify([{ id: 'inventado-55', type: 'typed', at: '2026-12-31T12:00:00.000Z', add: { 5: 3, 10: 1 }, remove: {}, note: '', undone: false }]);
export default { title: 'Lista para enviar: toda numa língua, também num telemóvel em inglês que já usava a versão antiga', async run(t) {
  const p = await t.open({ width: 390 }); p.setDefaultTimeout(8000);
  const c = await p.context().browser().newContext({ viewport: { width: 390, height: 844 }, locale: 'en-GB' }), e = await c.newPage(); e.setDefaultTimeout(8000);
  try {
    await e.goto(p.url()); await e.waitForSelector('.slot');
    const start = (prefs) => e.evaluate(([P, K, prefs, moves]) => { localStorage.clear(); localStorage.setItem(K, moves); localStorage.setItem(P, prefs); }, [PREFS, KEY, JSON.stringify(prefs), MOVES]).then(() => e.reload()).then(() => e.waitForSelector('.slot'));
    const list = () => e.evaluate(() => [document.getElementById('swap').value, document.getElementById('lang').value]);
    const choose = (v) => e.evaluate((v) => { const s = document.getElementById('lang'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, v);
    const english = /Spares: 5 ×2\nMissing \(312 of 314\): /, portuguese = /Repetidas: 5 ×2\nFaltam \(312 de 314\): /;
    await start({ lang: 'pt', grid: 'compact' });
    let [text, lang] = await list(); t.match(text, english, 'a preferência antiga não muda a língua da lista'); t.eq(lang, 'en', 'e a escolha mostra a língua da lista');
    await choose('pt'); [text] = await list(); t.match(text, portuguese, 'escolher Português dá a lista toda em português, com a página em inglês');
    await e.reload(); await e.waitForSelector('.slot'); [text, lang] = await list(); t.match(text, portuguese, 'e essa escolha fica guardada'); t.eq(lang, 'pt', 'com a escolha certa à vista');
    await e.click('#langbtn'); await e.click('#langbtn'); [text] = await list(); t.match(text, english, 'mudar a língua da página muda também a lista');
  } finally { await c.close(); }
} };
