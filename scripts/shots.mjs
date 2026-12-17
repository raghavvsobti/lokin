// Screenshots of app screens from the web export, with sample data, for a visual review.
// Usage: WEB_DIR=/tmp/dist-x PORT=8801 node scripts/shots.mjs <outDir> <dark|light> <width> Route1 Route2 ...
// Width 320 stands in for a phone with a large system font: the same squeeze on every row.
// Routes are artboard names (Water, Person). "Main" is Today. A route may carry a query: "Fast?x=1".
// MODE=sample (default) uses the sample data. MODE=empty is a set-up app with no data at all, for
// empty states. MODE=fresh is a first launch, for Login and onboarding.
// Add taps after "@": "HabitAdd@Save" clicks the text Save before the shot; "Water@Add a drink@Tea"
// clicks twice. Use it to see sheets, errors and the state after an action.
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
const mode = process.env.MODE ?? 'sample';
if (mode === 'empty') {
  await page.addInitScript(() => {
    if (!localStorage.getItem('lokin.settings')) localStorage.setItem('lokin.settings', JSON.stringify({ state: { mode: 'local', onboarded: true, appLock: false, name: 'Raghav', tourSeen: true }, version: 2 }));
  });
}
await page.goto(`${base}/`);
if (mode === 'sample') await page.getByText('Try with sample data').click();
await page.waitForTimeout(2500);
// THEME=slate picks a theme. LAYOUT=classic shows the Classic web layout (the default is Bento).
if (process.env.LAYOUT || process.env.THEME) {
  await page.evaluate(([layout, theme]) => { const k = 'lokin.settings'; const v = JSON.parse(localStorage.getItem(k) ?? '{}'); v.state = { ...(v.state ?? {}), ...(layout ? { webLayout: layout } : {}), ...(theme ? { theme } : {}) }; localStorage.setItem(k, JSON.stringify(v)); }, [process.env.LAYOUT ?? null, process.env.THEME ?? null]);
  await page.reload(); await page.waitForTimeout(1500);
}
const TAB = { Main: '', People: 'squad', Health: 'glow', Cards: 'brain', Things: 'stash', More: 'more' };
for (const r of routes) {
  const [target, ...taps] = r.split('@');
  const [name, q] = target.split('?');
  errors.length = 0;
  await page.goto(`${base}/${name in TAB ? TAB[name] : name}${q ? `?${q}` : ''}`);
  await page.waitForTimeout(1600);
  // A level-up or other celebration sheet would cover the page: wave it away first.
  if (!taps.length) { try { await page.getByText('Not now', { exact: true }).first().click({ timeout: 300 }); await page.waitForTimeout(400); } catch { /* none showing */ } }
  for (const t of taps) {
    try { await page.getByText(t, { exact: true }).first().click({ timeout: 3000 }); } catch { try { await page.getByLabel(t).first().click({ timeout: 2000 }); } catch { console.log(`  could not tap "${t}" on ${name}`); } }
    await page.waitForTimeout(700);
  }
  const h = await page.evaluate(() => (() => { const sc = document.querySelector('[data-testid="page-scroll"]'); if (sc) return sc.scrollHeight + sc.getBoundingClientRect().top; return Math.max(...[...document.querySelectorAll('*')].map((e) => e.scrollHeight)); })());
  await page.setViewportSize({ width: Number(width), height: Math.min(3600, Math.max(900, h)) });
  for (let k=0;k<4;k++){ const h2 = await page.evaluate(() => (() => { const sc = document.querySelector('[data-testid="page-scroll"]'); if (sc) return sc.scrollHeight + sc.getBoundingClientRect().top; return Math.max(...[...document.querySelectorAll('*')].map((e) => e.scrollHeight)); })()); await page.setViewportSize({ width: Number(width), height: Math.min(4000, Math.max(900, h2 + 140)) }); await page.waitForTimeout(300);} 
  const file = `${out}/${name}${taps.length ? `+${taps.length}` : ''}-${mode === 'sample' ? '' : `${mode}-`}${process.env.LAYOUT ? `${process.env.LAYOUT}-` : ''}${scheme}-${width}.png`;
  await page.screenshot({ path: file });
  await page.setViewportSize({ width: Number(width), height: 700 });
  console.log(`${file}${errors.length ? `  PAGE ERROR: ${errors[0]}` : ''}`);
}
await browser.close();
srv.kill();
