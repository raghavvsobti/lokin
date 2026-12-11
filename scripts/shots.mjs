// Screenshots of app screens from the web export, with sample data, for a visual review.
// Usage: WEB_DIR=/tmp/dist-x PORT=8801 node scripts/shots.mjs <outDir> <dark|light> <width> Route1 Route2 ...
// Width 320 stands in for a phone with a large system font: the same squeeze on every row.
// Routes are artboard names (Water, Person). "Main" is Today. A route may carry a query: "Fast?x=1".
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [out, scheme, width, ...routes] = process.argv.slice(2);
const port = process.env.PORT ?? '8801';
mkdirSync(out, { recursive: true });
const srv = spawn('node', ['e2e/serve.mjs'], { stdio: 'ignore', env: { ...process.env, PORT: port } });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
const page = await browser.newPage({ viewport: { width: Number(width), height: 700 }, colorScheme: scheme, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
const base = `http://localhost:${port}`;
await page.goto(`${base}/`);
await page.getByText('Try with sample data').click();
await page.waitForTimeout(2500);
const TAB = { Main: '', People: 'squad', Health: 'glow', Cards: 'brain', Things: 'stash' };
for (const r of routes) {
  const [name, q] = r.split('?');
  errors.length = 0;
  await page.goto(`${base}/${name in TAB ? TAB[name] : name}${q ? `?${q}` : ''}`);
  await page.waitForTimeout(1600);
  const h = await page.evaluate(() => Math.max(...[...document.querySelectorAll('*')].map((e) => e.scrollHeight)));
  await page.setViewportSize({ width: Number(width), height: Math.min(3600, Math.max(900, h)) });
  for (let k=0;k<4;k++){ const h2 = await page.evaluate(() => Math.max(...[...document.querySelectorAll('*')].map((e) => e.scrollHeight))); await page.setViewportSize({ width: Number(width), height: Math.min(4000, Math.max(900, h2 + 140)) }); await page.waitForTimeout(300);} 
  const file = `${out}/${name}-${scheme}-${width}.png`;
  await page.screenshot({ path: file });
  await page.setViewportSize({ width: Number(width), height: 700 });
  console.log(`${file}${errors.length ? `  PAGE ERROR: ${errors[0]}` : ''}`);
}
await browser.close();
srv.kill();
