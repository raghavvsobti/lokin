/**
 * A helper called inside a reanimated worklet must be a worklet itself. If it is not, the
 * app dies on the phone the moment that screen draws, and jest never sees it (reanimated is
 * stubbed). This reads the source: every imported helper called inside a worklet hook must
 * carry the 'worklet' directive where it is defined.
 */
type Entry = { name: string; isDirectory(): boolean };
const fs = require('fs') as { readFileSync(p: string, e: 'utf8'): string; existsSync(p: string): boolean; readdirSync(p: string, o: { withFileTypes: true }): Entry[] };
const path = require('path') as { join(...p: string[]): string; dirname(p: string): string; relative(a: string, b: string): string };

const ROOT = path.join(__dirname, '..', '..');
const HOOKS = ['useDerivedValue', 'useAnimatedStyle', 'useFrameCallback', 'useAnimatedReaction', 'useAnimatedProps'];

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '__tests__' || e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

/** The text of each worklet hook call, found by matching brackets. */
function hookBodies(src: string): string[] {
  const out: string[] = [];
  for (const h of HOOKS) {
    let from = 0;
    for (;;) {
      const at = src.indexOf(`${h}(`, from);
      if (at < 0) break;
      let depth = 0;
      let i = at + h.length;
      for (; i < src.length; i++) {
        if (src[i] === '(') depth++;
        else if (src[i] === ')' && --depth === 0) break;
      }
      out.push(src.slice(at + h.length, i));
      from = i;
    }
  }
  return out;
}

function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith('@/') ? path.join(ROOT, spec.slice(2)) : path.join(path.dirname(from), spec);
  for (const ext of ['.ts', '.tsx', '/index.ts']) if (fs.existsSync(base + ext)) return base + ext;
  return null;
}

/** True when `name` is a function in `src` whose body starts with the directive. Constants pass. */
function isWorklet(src: string, name: string): boolean {
  const fn = new RegExp(`(?:function\\s+${name}\\s*\\(|(?:const|let)\\s+${name}\\s*=\\s*(?:\\([^)]*\\)|\\w+)\\s*(?::[^=]+)?=>)`).exec(src);
  if (!fn) return true;
  const rest = src.slice(fn.index);
  if (!/^function/.test(rest)) {
    const arrow = rest.slice(rest.indexOf('=>') + 2);
    if (!/^\s*\{/.test(arrow)) return false;
  }
  // Up to the end of this top-level function: a closing brace at the start of a line.
  const end = rest.search(/\n\}/);
  return /\{\s*['"]worklet['"];/.test(end < 0 ? rest : rest.slice(0, end));
}

it('PLATFORM-Worklet-01 every helper called inside a worklet is a worklet', () => {
  const bad: string[] = [];
  for (const file of walk(ROOT)) {
    const src = fs.readFileSync(file, 'utf8');
    const bodies = hookBodies(src);
    if (!bodies.length) continue;
    for (const m of src.matchAll(/import\s+(?!type)\{([^}]+)\}\s+from\s+'((?:\.|@\/)[^']+)'/g)) {
      const target = resolve(file, m[2]);
      if (!target) continue;
      const tsrc = fs.readFileSync(target, 'utf8');
      for (const raw of m[1].split(',')) {
        const name = raw.replace(/^\s*type\s+.*/, '').trim().split(/\s+as\s+/).pop()!;
        if (!name || !bodies.some((b) => new RegExp(`\\b${name}\\(`).test(b))) continue;
        if (!isWorklet(tsrc, name)) bad.push(`${path.relative(ROOT, file)}: ${name} from ${path.relative(ROOT, target)}`);
      }
    }
  }
  expect(bad).toEqual([]);
});
