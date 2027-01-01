'use strict';
const path = require('node:path');
const { spawnSync } = require('node:child_process');
// Explicit test entry points; fixture modules are not independent test suites.
for (const name of ['toques.cjs', 'promessas.cjs', 'copias.cjs', 'catalogos.cjs', 'imagens.cjs', 'imagens-interface.cjs']) {
  const result = spawnSync(process.execPath, [path.join(__dirname, name)], { stdio: 'inherit' });
  if (result.error) { console.error(result.error); process.exit(1); }
  if (result.status !== 0) process.exit(result.status || 1);
}
