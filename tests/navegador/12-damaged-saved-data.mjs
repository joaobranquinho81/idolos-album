import { KEY, domTap, rawMoves, ui } from './apoio/lib.mjs';

export default {
  title: 'Dados guardados danificados (texto cortado): nada é apagado nem gravado por cima, e a mensagem diz o que se passa',
  async run(t) {
    const bad = '[{"id":"x","type":"taps","add":{"5":1},"undone":false},{bad json';
    const p = await t.open({ init: { fn: ([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, arg: [KEY, bad] } });
    const u = await ui(p);
    t.match(u.live, /danificados/, 'the message says the saved data is damaged');
    t.match(u.live, /Nada foi apagado/, 'and that nothing was erased');
    await domTap(p, 7);
    await p.waitForTimeout(1500);
    t.eq(await rawMoves(p), bad, 'the damaged text is left exactly as it was (never overwritten)');
    t.match((await ui(p)).live, /danificados|não consegue guardar|Não ficou guardado/i, 'the page keeps saying it cannot save');
  },
};
