#!/usr/bin/env node
/**
 * Lists test IDs from docs/specs/*.md that no test mentions, and table rows whose
 * ID breaks the D2 pattern. P1-FOUNDATIONS.md rows are all Phase 1. Other specs
 * carry a Phase column, and only rows marked P1 are required.
 *
 * A test covers an ID when a file under src, test or e2e holds the ID right
 * after a quote or backtick (a test title) or in a Maestro flow.
 *
 * Usage: node scripts/spec-coverage.mjs [--fail | --warn] [--root <dir>] [--phase P1]
 * Mode: warn by default (exit 0). Blocking: pass --fail, or set SPEC_COVERAGE_MODE=fail or GUARD_MODE=fail.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { flagValue, guardMode } from './guard-mode.mjs';

const ID_PATTERN = /^(FOUND|PLATFORM|START|TODAY|SQUAD|GLOW|LEARN|GROW|DRIP|STASH)-[A-Za-z]+-\d{2}$/;
const ID_LIKE = /^[A-Za-z][A-Za-z]*-[A-Za-z]+-\d+$|^[A-Za-z]+-\d+$/;

/** @param {string} dir @param {RegExp} match */
function walk(dir, match) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : walk(p, match);
    return match.test(e.name) ? [p] : [];
  });
}

const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

/**
 * Read every acceptance table row of one spec file.
 * @param {string} file
 * @returns {{ id: string, phase: string, line: number, spec: string }[]}
 */
export function specRows(file) {
  const rows = [];
  let phaseCol = -1;
  let inTable = false;
  fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (!line.startsWith('|')) { inTable = false; return; }
    const c = cells(line);
    if (c[0] === 'ID') { inTable = true; phaseCol = c.indexOf('Phase'); return; }
    if (!inTable || /^-+$/.test(c[0].replace(/\s|:/g, ''))) return;
    rows.push({ id: c[0], phase: phaseCol >= 0 ? c[phaseCol] : 'P1', line: i + 1, spec: path.basename(file) });
  });
  return rows;
}

/** IDs mentioned by tests. @param {string} root */
export function testedIds(root) {
  const files = [
    ...walk(path.join(root, 'src'), /\.test\.tsx?$/),
    ...walk(path.join(root, 'test'), /\.test\.tsx?$/),
    ...walk(path.join(root, 'e2e'), /\.(spec\.ts|yaml|yml)$/),
  ];
  const found = new Set();
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    const re = f.endsWith('.ts') || f.endsWith('.tsx') ? /['"`]([A-Z]+-[A-Za-z]+-\d+)\b/g : /\b([A-Z]+-[A-Za-z]+-\d+)\b/g;
    for (const m of text.matchAll(re)) found.add(m[1]);
  }
  return found;
}

/**
 * Compare specs with tests.
 * @param {string} root
 * @param {string} phase
 */
export function coverage(root, phase = 'P1') {
  const rows = walk(path.join(root, 'docs', 'specs'), /\.md$/).flatMap(specRows);
  const tested = testedIds(root);
  const malformed = rows.filter((r) => !ID_PATTERN.test(r.id) && ID_LIKE.test(r.id));
  const required = rows.filter((r) => ID_PATTERN.test(r.id) && r.phase === phase);
  const missing = required.filter((r) => !tested.has(r.id));
  return { total: required.length, missing, malformed };
}

function main() {
  const argv = process.argv.slice(2);
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.resolve(flagValue(argv, '--root') ?? path.join(here, '..'));
  const phase = flagValue(argv, '--phase') ?? 'P1';
  const mode = guardMode(argv, process.env, 'SPEC_COVERAGE_MODE');
  const { total, missing, malformed } = coverage(root, phase);
  for (const r of missing) console.log(`missing ${r.id}  (${r.spec}:${r.line})`);
  for (const r of malformed) console.log(`malformed ${r.id}  (${r.spec}:${r.line})`);
  console.log(`spec-coverage: ${total - missing.length} of ${total} ${phase} IDs have a test, ${missing.length} missing, ${malformed.length} malformed (${mode} mode)`);
  if ((missing.length || malformed.length) && mode === 'fail') process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
