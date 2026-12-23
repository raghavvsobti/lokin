/** @jest-environment node */
/* PLATFORM-Stats-14, Stats-19, Notify-01, Obs-07, Test-* rows: the guards and the test set up, run for real. */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ESLint } from 'eslint';

const repo = path.resolve(__dirname, '../../..');
const node = process.execPath;
const config = () => require(path.join(repo, 'eslint.config.js'));

async function lintText(code: string, filePath: string) {
  const eslint = new ESLint({ cwd: repo, overrideConfigFile: true, overrideConfig: config() });
  const [res] = await eslint.lintText(code, { filePath: path.join(repo, filePath) });
  return res.messages;
}

function tmpRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'betterish-platform-'));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

const run = (script: string, args: string[], env: Record<string, string> = {}) =>
  spawnSync(node, [path.join(repo, 'scripts', script), ...args], { encoding: 'utf8', env: { PATH: process.env.PATH ?? '', ...env } });

/** Violations in today's code that other groups still have to clear. A new one fails the test. */
const KNOWN = new Set([
  'src/features/recap/gather.ts:no-restricted-imports',
  'src/features/shell/launch.ts:no-restricted-imports',
]);

let scanned: string[] | null = null;
/** Every ESLint error in src for the guard rules. ESLint's file scan needs a real Node process, so it runs outside the jest sandbox. */
function scanSrc(): string[] {
  if (scanned) return scanned;
  const script = `
    const { ESLint } = require(${JSON.stringify(path.join(repo, 'node_modules', 'eslint'))});
    (async () => {
      const eslint = new ESLint({ cwd: ${JSON.stringify(repo)}, overrideConfigFile: true, overrideConfig: require(${JSON.stringify(path.join(repo, 'eslint.config.js'))}) });
      const results = await eslint.lintFiles(['src/**/*.{ts,tsx}']);
      const out = results.flatMap((r) => r.messages.filter((m) => m.severity === 2).map((m) => ({ file: r.filePath, rule: m.ruleId })));
      process.stdout.write(JSON.stringify(out));
    })();`;
  const r = spawnSync(node, ['-e', script], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`lint scan failed ${r.stderr}`);
  const messages = JSON.parse(r.stdout) as { file: string; rule: string }[];
  scanned = [...new Set(messages.filter((m) => ['no-restricted-imports', 'no-restricted-syntax', 'no-empty'].includes(m.rule)).map((m) => `${m.file.replace(`${repo}/`, '')}:${m.rule}`))];
  return scanned;
}

describe('PLATFORM guards', () => {
  it('PLATFORM-Stats-14 the fixed-numbers script fails on a screen with <T>9 days</T> and names file and line', () => {
    const dir = tmpRepo({ 'src/app/Bad.tsx': 'import x from "y";\nexport default function S() { return <T>9 days</T>; }\n' });
    const r = run('no-fixed-numbers.mjs', ['--fail', '--root', dir]);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain(`${path.join('src', 'app', 'Bad.tsx')}:2`);
  });

  it('PLATFORM-Obs-07 an empty catch block is an error', async () => {
    const msgs = await lintText('export function f() { try { g(); } catch (e) {} }\n', 'src/lib/x.ts');
    expect(msgs.filter((m) => m.ruleId === 'no-empty' && m.severity === 2)).toHaveLength(1);
  });

  it('PLATFORM-Test-04 Date.now and new Date() in src/lib outside time.ts are errors', async () => {
    const msgs = await lintText('export const a = Date.now();\nexport const b = new Date();\n', 'src/lib/inbox.ts');
    expect(msgs.map((m) => [m.ruleId, m.line])).toEqual([['no-restricted-syntax', 1], ['no-restricted-syntax', 2]]);
    expect(await lintText('export const a = Date.now();\n', 'src/lib/time.ts')).toHaveLength(0);
  });

  it('PLATFORM-Stats-19 no feature imports another feature store, apart from the two known cases still to clear', () => {
    const found = scanSrc().filter((f) => f.endsWith(':no-restricted-imports') && f.startsWith('src/features/') && !f.includes('src/features/shell/launch.ts'));
    expect(found.filter((f) => !KNOWN.has(f))).toEqual([]);
  }, 180_000);

  it('PLATFORM-Notify-01 no file outside src/lib/notify imports expo-notifications', async () => {
    const bad = await lintText("import * as N from 'expo-notifications';\nexport const x = N;\n", 'src/features/alarms/x.ts');
    expect(bad.map((m) => m.ruleId)).toEqual(['no-restricted-imports']);
    expect(await lintText("import * as N from 'expo-notifications';\nexport const x = N;\n", 'src/lib/notify/engine.ts')).toHaveLength(0);
    expect(scanSrc().filter((f) => !KNOWN.has(f))).toEqual([]);
  }, 180_000);

  it('PLATFORM-Test-03 the date suites run once in each of four time zones', () => {
    const cfg = require(path.join(repo, 'jest.config.js')) as { projects: { displayName: string; globals?: { __BETTERISH_TZ__?: string }; testRegex?: string[] }[] };
    const zones = cfg.projects.filter((p) => p.testRegex).map((p) => p.globals?.__BETTERISH_TZ__);
    expect(zones.sort()).toEqual(['America/Los_Angeles', 'Asia/Kolkata', 'Pacific/Auckland', 'UTC']);
    const dateRx = new RegExp(cfg.projects.find((p) => p.testRegex)?.testRegex?.[0] as string);
    expect(dateRx.test('/src/lib/__tests__/time.test.tsx')).toBe(true);
  });

  it('PLATFORM-Test-06 spec-coverage lists every ID with no test and exits 0 in warn mode', () => {
    const specs = '| ID | Phase | Level | Given |\n| --- | --- | --- | --- |\n| PLATFORM-Store-01 | P1 | unit | x |\n| PLATFORM-Store-02 | P1 | unit | x |\n';
    const dir = tmpRepo({ 'docs/specs/PLATFORM.md': specs, 'src/lib/__tests__/a.test.ts': "it('PLATFORM-Store-02 covered', () => {});\n" });
    const r = run('spec-coverage.mjs', ['--root', dir]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('missing PLATFORM-Store-01');
    expect(r.stdout).not.toContain('missing PLATFORM-Store-02');
  });

  it('PLATFORM-Test-10 with the coverage floor on, jest fails under 50 percent of the repo and 80 percent of src/lib', () => {
    const load = (floor: string | undefined) => {
      const saved = process.env.COVERAGE_FLOOR;
      if (floor === undefined) delete process.env.COVERAGE_FLOOR;
      else process.env.COVERAGE_FLOOR = floor;
      try {
        jest.resetModules();
        return (require(path.join(repo, 'jest.config.js')) as { coverageThreshold: Record<string, { lines: number }> }).coverageThreshold;
      } finally {
        if (saved === undefined) delete process.env.COVERAGE_FLOOR;
        else process.env.COVERAGE_FLOOR = saved;
      }
    };
    expect(load('1')).toEqual({ global: { lines: 50 }, './src/lib/': { lines: 80 } });
    expect(load(undefined).global.lines).toBe(0);
  });

  it('PLATFORM-Test-02 CI runs the type check and jest in the check job, a failing step fails the push, and test setup changes run the whole suite', () => {
    const ci = fs.readFileSync(path.join(repo, '.github/workflows/ci.yml'), 'utf8');
    const check = ci.slice(ci.indexOf('  check:'), ci.indexOf('  e2e-web:'));
    expect(check).toContain('npx tsc --noEmit');
    expect(check).toContain('npx jest');
    expect(check).not.toContain('continue-on-error');
    // A push runs the tests related to what changed; changes to test setup or packages run them all.
    expect(check).toContain('--changedSince');
    expect(check).toMatch(/test\/\|jest/);
    // The APK still type-checks before it builds, even though it runs beside the tests.
    expect(ci.slice(ci.indexOf('  apk:'), ci.indexOf('  e2e-android:'))).toContain('npx tsc --noEmit');
  });

  it('PLATFORM-Test-01 npm test is plain jest and the Store and Stats suites exist', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts.test).toBe('jest');
    for (const f of ['store.test.ts', 'stats.test.tsx']) expect(fs.existsSync(path.join(repo, 'src/lib/__tests__', f))).toBe(true);
  });
});
