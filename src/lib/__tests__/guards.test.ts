/** @jest-environment node */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ESLint } from 'eslint';

const repo = path.resolve(__dirname, '../../..');
const node = process.execPath;

async function lint(code: string, filePath: string) {
  // The config is passed in, because jest cannot run ESLint's dynamic import of a config file.
  const eslint = new ESLint({ cwd: repo, overrideConfigFile: true, overrideConfig: require(path.join(repo, 'eslint.config.js')) });
  const [res] = await eslint.lintText(code, { filePath: path.join(repo, filePath) });
  return res.messages;
}

function tmpRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'betterish-guard-'));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

function run(script: string, args: string[], env: Record<string, string> = {}) {
  return spawnSync(node, [path.join(repo, 'scripts', script), ...args], { encoding: 'utf8', env: { PATH: process.env.PATH ?? '', ...env } });
}

const screen = (text: string) => `export default function S() { return <T>${text}</T>; }\n`;

describe('FOUND guards', () => {
  it('FOUND-Guard-01 blocks a feature importing another feature store', async () => {
    const msgs = await lint("import { useHabits } from '@/features/habits/store';\nexport const x = useHabits;\n", 'src/features/glow/use.ts');
    expect(msgs.filter((m) => m.ruleId === 'no-restricted-imports' && m.severity === 2)).toHaveLength(1);
    const own = await lint("import { useGlow } from '@/features/glow/store';\nexport const x = useGlow;\n", 'src/features/glow/use.ts');
    expect(own).toHaveLength(0);
  });

  it('FOUND-Guard-01 keeps notifications, haptics, media and storage behind their module', async () => {
    const bad = await lint("import * as N from 'expo-notifications';\nimport * as H from 'expo-haptics';\nexport const x = [N, H];\n", 'src/app/Any.tsx');
    expect(bad.map((m) => m.ruleId)).toEqual(['no-restricted-imports', 'no-restricted-imports']);
    const ok = await lint("import * as H from 'expo-haptics';\nexport const x = H;\n", 'src/lib/haptics.ts');
    expect(ok).toHaveLength(0);
  });

  it('FOUND-Notify-01 only src/lib/notify may import expo-notifications', async () => {
    const code = "import * as N from 'expo-notifications';\nexport const x = N;\n";
    for (const file of ['src/features/alarms/schedule.ts', 'src/lib/inbox.ts', 'src/ui/x.tsx', 'src/app/Pings.tsx']) {
      expect((await lint(code, file)).map((m) => m.ruleId)).toEqual(['no-restricted-imports']);
    }
    expect(await lint(code, 'src/lib/notify/engine.ts')).toHaveLength(0);
  });

  it('FOUND-Guard-02 blocks Date.now, new Date() and Math.random in a feature', async () => {
    const code = 'export const a = Date.now();\nexport const b = new Date();\nexport const c = Math.random();\nexport const d = new Date(5);\n';
    const msgs = await lint(code, 'src/features/notes/x.ts');
    expect(msgs.map((m) => [m.ruleId, m.line])).toEqual([['no-restricted-syntax', 1], ['no-restricted-syntax', 2], ['no-restricted-syntax', 3]]);
    expect(await lint('export const a = Date.now();\n', 'src/lib/time.ts')).toHaveLength(0);
    expect(await lint('export const a = Date.now();\n', 'src/ui/anim.tsx')).toHaveLength(0);
  });

  it('FOUND-Guard-02 blocks an empty catch block', async () => {
    const msgs = await lint('export function f() { try { g(); } catch (e) {} }\n', 'src/app/X.tsx');
    expect(msgs.map((m) => m.ruleId)).toEqual(['no-empty']);
  });

  it('FOUND-Guard-03 no-fixed-numbers in fail mode exits 1 naming file and line', () => {
    const dir = tmpRepo({ 'src/app/Bad.tsx': `\n${screen('9 days')}` });
    const r = run('no-fixed-numbers.mjs', ['--fail', '--root', dir]);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain(`${path.join('src', 'app', 'Bad.tsx')}:2`);
  });

  it('FOUND-Guard-03 warn mode reports the same line and exits 0', () => {
    const dir = tmpRepo({ 'src/app/Bad.tsx': screen('9 days') });
    const r = run('no-fixed-numbers.mjs', ['--root', dir]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('Bad.tsx:1');
    expect(run('no-fixed-numbers.mjs', ['--root', dir], { GUARD_MODE: 'fail' }).status).toBe(1);
  });

  it('FOUND-Guard-04 no-fixed-numbers passes Step 1 of 2 and an allowlisted constant', () => {
    const allow = path.join(tmpRepo({ 'a.json': JSON.stringify({ allow: ['5 min zen streak'] }) }), 'a.json');
    const dir = tmpRepo({ 'src/app/Ok.tsx': screen('Step 1 of 2') + screen('5 min zen streak') });
    expect(run('no-fixed-numbers.mjs', ['--fail', '--root', dir, '--allow', allow]).status).toBe(0);
    const none = path.join(tmpRepo({ 'n.json': '{"allow":[]}' }), 'n.json');
    expect(run('no-fixed-numbers.mjs', ['--fail', '--root', dir, '--allow', none]).status).toBe(1);
  });

  it('FOUND-Guard-04 no-fixed-numbers flags a template literal but not a computed count', () => {
    const dir = tmpRepo({ 'src/app/T.tsx': 'export const a = `${n} days`;\nexport const b = `3 days left`;\n' });
    const r = run('no-fixed-numbers.mjs', ['--fail', '--root', dir]);
    expect(r.stdout).toContain('T.tsx:2');
    expect(r.stdout).not.toContain('T.tsx:1');
  });

  const specs = '| ID | Phase | Level | Given |\n| --- | --- | --- | --- |\n| TODAY-Main-01 | P1 | unit | x |\n| TODAY-Main-02 | P2 | unit | x |\n| TODAY-Main-9 | P1 | unit | x |\n';

  it('FOUND-Guard-05 spec-coverage lists an ID with no test, exit 0 in warn mode and 1 in fail mode', () => {
    const dir = tmpRepo({ 'docs/specs/today.md': specs });
    const warn = run('spec-coverage.mjs', ['--root', dir]);
    expect(warn.status).toBe(0);
    expect(warn.stdout).toContain('missing TODAY-Main-01');
    expect(warn.stdout).not.toContain('TODAY-Main-02');
    expect(run('spec-coverage.mjs', ['--root', dir, '--fail']).status).toBe(1);
    const covered = tmpRepo({ 'docs/specs/today.md': specs.replace('| TODAY-Main-9 | P1 | unit | x |\n', ''), 'src/x/__tests__/a.test.ts': "it('TODAY-Main-01 shows', () => {});\n" });
    expect(run('spec-coverage.mjs', ['--root', covered, '--fail']).status).toBe(0);
  });

  it('FOUND-Guard-06 spec-coverage lists IDs that break the D2 pattern as malformed', () => {
    const dir = tmpRepo({ 'docs/specs/today.md': specs });
    const r = run('spec-coverage.mjs', ['--root', dir]);
    expect(r.stdout).toContain('malformed TODAY-Main-9');
  });

  it('FOUND-Guard-03 the real repo scan runs and reports without crashing', () => {
    const out = execFileSync(node, [path.join(repo, 'scripts', 'no-fixed-numbers.mjs')], { encoding: 'utf8' });
    expect(out).toMatch(/no-fixed-numbers: \d+ found \(warn mode\)/);
  });
});
