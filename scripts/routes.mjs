// Prints every screen name from src/lib/routes.ts, one per line, for the screenshot runs.
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/lib/routes.ts', import.meta.url), 'utf8');
const block = src.slice(src.indexOf('export const ROUTES'), src.indexOf('];', src.indexOf('export const ROUTES')));
const names = [...block.matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1]);
// Tab roots open by their short paths.
const PATHS = { Main: '', People: 'squad', Health: 'glow', Cards: 'brain', Things: 'stash', More: 'more' };
for (const n of names) console.log(`${n} ${PATHS[n] ?? n}`);
