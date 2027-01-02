// Throwaway: pictures of the Med kit on main and on this branch, same data, phone size.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { cabinet } from './medkit-samples.mjs';
fs.mkdirSync('shots', { recursive: true });
const serve = (dir, port) => spawn('node', ['e2e/serve.mjs'], { env: { ...process.env, WEB_DIR: dir, PORT: String(port) }, stdio: 'inherit' });
const servers = [serve('dist-before', 8801), serve('dist', 8802)];
await new Promise((r) => setTimeout(r, 1500));
const versions = JSON.parse(fs.readFileSync('src/lib/store-versions.json', 'utf8'));
const browser = await chromium.launch();
async function open(port, n, look, tweak) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  const data = cabinet(n); tweak?.(data);
  const stores = { settings: { mode: 'local', onboarded: true, signedIn: true, appLock: false, name: 'Test', tourSeen: true, theme: 'bubblegum', appearance: 'dark', ...look }, medicine: data };
  await page.addInitScript((l) => { for (const [k, state, version] of l) localStorage.setItem(`lokin.${k}`, JSON.stringify({ state, version })); }, Object.entries(stores).map(([k, v]) => [k, v, versions[k] ?? 1]));
  await page.goto(`http://127.0.0.1:${port}/Medicine`);
  await page.getByText('Med kit').first().waitFor();
  await page.waitForTimeout(1500);
  return page;
}
const snap = (p, name) => p.waitForTimeout(600).then(() => p.screenshot({ path: `shots/${name}.png` }));
const steps = {
  before: async () => { const p = await open(8801, 100); await snap(p, 'before-100'); await p.mouse.move(200, 600); await p.mouse.wheel(0, 2500); await snap(p, 'before-100-scrolled'); },
  after: async () => {
    const p = await open(8802, 100); await snap(p, 'after-100');
    await p.mouse.move(200, 600); await p.mouse.wheel(0, 2500); await snap(p, 'after-100-scrolled');
    await p.evaluate(async () => { const el = document.querySelector('[data-testid=kit-list]'); for (let i = 0; i < 40; i++) { el.scrollTop = el.scrollHeight; await new Promise((r) => setTimeout(r, 50)); } }); await snap(p, 'after-100-end');
  },
  search: async () => {
    const p = await open(8802, 100); const t = Date.now(); await p.getByLabel('Search the Med kit').fill('paracet'); await p.getByText('2 of 100').waitFor(); console.log('SEARCH_MS', Date.now() - t); await snap(p, 'after-search');
    await p.getByLabel('Search the Med kit').fill('very long name'); await snap(p, 'after-long-name');
    await p.getByLabel('Search the Med kit').fill('Betadine'); await snap(p, 'after-nothing');
  },
  filters: async () => {
    const p = await open(8802, 100); await p.getByLabel('Expired, 10').click(); await snap(p, 'after-expired');
    await p.getByLabel('Sort and select').click(); await snap(p, 'after-sort'); await p.getByText('Select several').click(); await p.getByText('Select these').click(); await snap(p, 'after-select');
    await p.getByText('Delete 10').click(); await snap(p, 'after-confirm');
  },
  uses: async () => { const p = await open(8802, 100); await p.getByLabel('Used for. Pick a use').click(); await snap(p, 'after-uses'); await p.getByText('Allergy', { exact: true }).click(); await snap(p, 'after-allergy'); },
  sheet: async () => { const p = await open(8802, 100, {}, (d) => { const m = d.meds[0]; m.dose = 'As printed on the box'; m.warnings = 'Sample warning copied from a label'; m.stock = 12; }); await p.getByLabel('Search the Med kit').fill((await p.evaluate(() => JSON.parse(localStorage.getItem('lokin.medicine')).state.meds[0].name))); await p.waitForTimeout(500); await p.getByTestId('kit-list').getByRole('button').nth(1).click(); await snap(p, 'after-sheet'); },
  log: async () => { const p = await open(8802, 100); await p.getByText('Log a dose from the kit').click(); await snap(p, 'after-log'); },
  light: async () => { const p = await open(8802, 100, { appearance: 'light' }); await snap(p, 'after-100-light'); const q = await open(8802, 100, { appearance: 'light', theme: 'bodega' }); await snap(q, 'after-100-bodega-light'); },
  pro: async () => { const p = await open(8802, 100, { theme: 'slate' }); await snap(p, 'after-100-slate'); },
  small: async () => { for (const n of [0, 1, 18]) { const p = await open(8802, n); await snap(p, `after-${n}`); } const q = await open(8802, 18, {}, (d) => { d.meds.slice(0, 3).forEach((m) => { m.remindTimes = [540]; }); }); await snap(q, 'after-18-reminders'); },
  add: async () => { const p = await open(8802, 18); await p.goto('http://127.0.0.1:8802/MedAdd?name=Antacid%20chewable'); await p.waitForTimeout(1500); await snap(p, 'after-add'); await p.getByText('Save and add another').scrollIntoViewIfNeeded(); await snap(p, 'after-add-end'); },
  wide: async () => { const p = await open(8802, 100); await p.setViewportSize({ width: 1280, height: 900 }); await snap(p, 'after-wide'); },
  speed: async () => {
    for (const [name, port] of [['before', 8801], ['after', 8802]]) {
      const p = await open(port, 100); const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await p.mouse.move(200, 600);
      await p.evaluate(() => { window.f = []; let t = performance.now(); const k = (n) => { window.f.push(n - t); t = n; requestAnimationFrame(k); }; requestAnimationFrame(k); });
      for (let i = 0; i < 60; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(16); }
      console.log('SCROLL', name, await p.evaluate(() => { const f = window.f.slice(5).sort((a, b) => a - b); return JSON.stringify({ frames: f.length, median: Math.round(f[f.length >> 1]), p95: Math.round(f[Math.floor(f.length * 0.95)]), max: Math.round(f.at(-1)) }); }));
    }
  },
};
for (const [k, f] of Object.entries(steps)) { try { await f(); console.log('ok', k); } catch (e) { console.log('FAIL', k, String(e).slice(0, 600)); } }
await browser.close(); servers.forEach((s) => s.kill()); process.exit(0);
