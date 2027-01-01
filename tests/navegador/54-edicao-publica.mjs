// The published edition carries no card pictures: it must not ask the site for picture files that are not there,
// and must not tell people that it has photographs. Copies made with pictures are covered by 43-copia-privada.
import fs from 'node:fs'; import path from 'node:path';
export default { title: 'Edição sem imagens: não pede ficheiros que não tem nem anuncia fotografias', async run(t) {
  const has = (folder) => fs.existsSync(path.join(t.siteDir, 'assets', folder));
  const p = await t.open({ width: 390 }); p.setDefaultTimeout(8000);
  // The test server answers a missing file with the page itself, so a page under /assets/ also counts as missing.
  const asked = [], missing = []; p.context().on('response', (r) => { const u = new URL(r.url()).pathname; if (u.includes('/assets/')) asked.push(u); if (r.status() === 404 || (u.includes('/assets/') && /text\/html/.test(r.headers()['content-type'] || ''))) missing.push(u); });
  const updates = async () => { await p.click('#community-open'); await p.waitForSelector('#community[open]'); await p.click('[data-community-page="updates"]'); return p.textContent('#community-update-list'); };
  const told = await updates();
  t.ok(/Preparar a troca|Prepare the swap|Encontros/.test(told), 'as novidades da app aparecem');
  if (!has('idolos-fronts') && !has('wc26-bundles')) t.eq(/fotografias|photographs/i.test(told), false, 'as novidades não falam de fotografias que esta edição não tem');
  await p.evaluate(() => localStorage.setItem('colecao-aberta', 'mundial26')); await p.reload(); await p.waitForSelector('.sechead');
  for (const team of ['Portugal', 'México', 'Brasil']) { await p.fill('#quickadd', team); await p.press('#quickadd', 'Enter'); await p.waitForTimeout(350); }
  await p.waitForSelector('.slot[data-code="POR 1"]'); await p.waitForTimeout(900);
  if (!has('wc26-bundles')) t.eq(asked.filter((u) => u.includes('wc26-bundles')), [], 'o Mundial não pede imagens que esta edição não tem');
  t.eq(missing, [], 'nenhum pedido fica sem resposta (404)');
  await p.reload(); await p.waitForSelector('.sechead'); await p.waitForTimeout(600);
  t.eq(missing, [], 'nem depois de voltar a abrir');
} };
