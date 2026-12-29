// Runs the Angular CLI's serve or build with the PrimeUI license key.
//
// The key comes from PRIMEUI_LICENSE_KEY in the environment, or else in .env. Without one
// the app works too, but shows a notice about the license.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
if (existsSync(`${root}/.env`)) {
  loadEnvFile(`${root}/.env`);
}
const key = JSON.stringify(process.env.PRIMEUI_LICENSE_KEY ?? '');

const ng = spawn(
  process.execPath,
  [`${root}/node_modules/@angular/cli/bin/ng.js`, ...process.argv.slice(2), '--define', `PRIMEUI_LICENSE_KEY=${key}`],
  { stdio: 'inherit' },
);
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => ng.kill(signal));
}
ng.on('exit', (code) => process.exit(code ?? 1));
