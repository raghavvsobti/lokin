import fs from 'node:fs';
import path from 'node:path';

const APP = path.resolve(__dirname, '../../src/app');
const DESIGN = path.resolve(__dirname, '../../design/screens');

/** Tab roots are named after their artboard but live in short files (CLAUDE.md, Routes). */
export const ROOT_FILES: Record<string, string> = { Main: 'index', People: 'squad', Health: 'glow', Cards: 'brain', Things: 'stash', More: 'more' };

/** One screen: the artboard name, the file name under src/app, and whether it reads an `id` param. */
export type Route = { name: string; file: string; takesId: boolean };

const ID_PARAM = /useLocalSearchParams<\{[^}]*\bid\??:/;

/** Every file in `src/app` that is a screen, with the artboard name it answers to. */
export function listRoutes(): Route[] {
  const byFile = Object.fromEntries(Object.entries(ROOT_FILES).map(([name, file]) => [file, name]));
  return fs
    .readdirSync(APP)
    .filter((f) => f.endsWith('.tsx') && !f.startsWith('_') && !f.startsWith('+'))
    .map((f) => f.replace(/\.tsx$/, ''))
    .map((file) => ({
      name: byFile[file] ?? file,
      file,
      takesId: ID_PARAM.test(fs.readFileSync(path.join(APP, `${file}.tsx`), 'utf8')),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Artboard names in `design/screens`, light files only. */
export function listArtboards(): string[] {
  return fs
    .readdirSync(DESIGN)
    .filter((f) => f.endsWith('.dc.html') && !f.endsWith('Dark.dc.html'))
    .map((f) => f.replace(/\.dc\.html$/, ''))
    .sort();
}
