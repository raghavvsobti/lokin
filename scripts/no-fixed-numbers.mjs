#!/usr/bin/env node
/**
 * Fails (or warns) when a screen prints a hard coded count next to a unit, such as
 * `<T>9 days</T>`. Counts must come from useStat (D10, D32, PLATFORM S2 item 7).
 *
 * Scans JSX text, string literals used as JSX children and template literals in
 * src/app/**. A text passes when it contains a string from
 * scripts/no-fixed-numbers.allow.json.
 *
 * Usage: node scripts/no-fixed-numbers.mjs [--fail | --warn] [--root <dir>] [--allow <file>]
 * Mode: warn by default. Blocking: pass --fail, or set NO_FIXED_NUMBERS_MODE=fail or GUARD_MODE=fail.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { flagValue, guardMode } from './guard-mode.mjs';

const UNITS = /\b\d+\s*(days?|on|low|open|today|sharing|skills?|new|left|min|h)\b/;
const here = path.dirname(fileURLToPath(import.meta.url));

/** @param {string} dir */
function sourceFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sourceFiles(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

/**
 * Find fixed number texts in one file.
 * @param {string} file
 * @param {string[]} allow
 * @returns {{ file: string, line: number, text: string }[]}
 */
export function scanFile(file, allow) {
  const code = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found = [];
  const check = (node, text) => {
    const flat = text.replace(/\s+/g, ' ').trim();
    if (!UNITS.test(flat) || allow.some((a) => flat.includes(a))) return;
    found.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, text: flat });
  };
  const visit = (node) => {
    if (ts.isJsxText(node)) check(node, node.text);
    else if (ts.isNoSubstitutionTemplateLiteral(node)) check(node, node.text);
    else if (ts.isTemplateExpression(node)) check(node, [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(' '));
    else if (ts.isStringLiteral(node) && ts.isJsxExpression(node.parent) && !ts.isJsxAttribute(node.parent.parent)) check(node, node.text);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

/**
 * Scan every screen under `<root>/src/app`.
 * @param {string} root
 * @param {string[]} allow
 */
export function scan(root, allow) {
  return sourceFiles(path.join(root, 'src', 'app')).flatMap((f) => scanFile(f, allow));
}

function main() {
  const argv = process.argv.slice(2);
  const root = path.resolve(flagValue(argv, '--root') ?? path.join(here, '..'));
  const allowFile = flagValue(argv, '--allow') ?? path.join(here, 'no-fixed-numbers.allow.json');
  const allow = fs.existsSync(allowFile) ? JSON.parse(fs.readFileSync(allowFile, 'utf8')).allow ?? [] : [];
  const mode = guardMode(argv, process.env, 'NO_FIXED_NUMBERS_MODE');
  const hits = scan(root, allow);
  for (const h of hits) console.log(`${path.relative(root, h.file)}:${h.line}  fixed number in text: "${h.text}"`);
  console.log(`no-fixed-numbers: ${hits.length} found (${mode} mode)`);
  if (hits.length && mode === 'fail') process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
