/**
 * LG: layout guard for the Glow, Brain and Stash tabs on a large system font in dark mode.
 * Reads source and flags the layout mistakes that already shipped once on other tabs.
 * Allow-list entries need a reason. Tests below: LG1 names never truncate, LG2 no fixed-width text boxes,
 * LG3 no squeezed trail columns, LG4 no shouty caps, LG5 button rows wrap, LG6 hero text uses fixed ink.
 */
type Entry = { name: string; isDirectory(): boolean };
const fs = require('fs') as { readFileSync(p: string, e: 'utf8'): string; existsSync(p: string): boolean; readdirSync(p: string, o: { withFileTypes: true }): Entry[] };
const path = require('path') as { join(...p: string[]): string; resolve(...p: string[]): string; relative(a: string, b: string): string };

const ROOT = path.resolve(__dirname, '../../../..');
const APP = path.join(ROOT, 'src/app');
const FEATURES = path.join(ROOT, 'src/features');

const SCREENS = [
  'glow', 'Emergency', 'Exercise', 'ExercisePick', 'GymDay', 'GymPlan', 'GymPlanEdit', 'Medicine', 'MedAdd', 'Salon', 'SalonAdd', 'SalonVisit',
  'Sick', 'Sips', 'SipAdd', 'Water', 'Fast',
  'brain', 'Dictionary', 'GoalAdd', 'Goals', 'Grow', 'Journal', 'Manifest', 'ManifestAdd', 'ManifestPing', 'ManifestSession', 'Meditate',
  'MeditateAdd', 'MeditatePlay', 'Mood', 'Reading', 'VisionBoard', 'WordCheck', 'Words', 'Notes', 'NoteList', 'NoteEdit', 'NoteDraw', 'CardAdd',
  'stash', 'CarCheck', 'CarPart', 'CarLogAdd', 'ClothAdd', 'ClothItem', 'ClothPhotos', 'FitAdd', 'GadgetAdd', 'GadgetItem', 'Gadgets', 'Home',
  'HomeAdd', 'ListAdd', 'Lists', 'Outfit', 'Packing', 'Supplies', 'SupplyAdd', 'SupplyItem', 'DocAdd',
];
const FEATURE_DIRS = [
  'glow', 'gym', 'medicine', 'salon', 'sips', 'water', 'care', 'zen', 'journal', 'words', 'reading', 'goals', 'grow', 'cards', 'manifest',
  'notes', 'car', 'wardrobe', 'gadgets', 'home', 'lists', 'supplies', 'stash', 'learn',
];
const SKIP_FILES = new Set([path.join(FEATURES, 'notes/lock.ts')]);

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== '__tests__') walk(p, out); }
    else if (/\.tsx$/.test(e.name) && !SKIP_FILES.has(p)) out.push(p);
  }
  return out;
}

const files = [
  ...SCREENS.map((n) => path.join(APP, `${n}.tsx`)),
  ...FEATURE_DIRS.flatMap((d) => walk(path.join(FEATURES, d))),
].filter((f) => fs.existsSync(f));

type Hit = { file: string; line: number; text: string };
const rel = (f: string) => path.relative(ROOT, f);

function scan(re: RegExp, filter?: (line: string, all: string[], i: number) => boolean): Hit[] {
  const hits: Hit[] = [];
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((text: string, i: number) => {
      if (/lg-allow/.test(text) || (i > 0 && /lg-allow/.test(lines[i - 1]))) return;
      if (re.test(text) && (!filter || filter(text, lines, i))) hits.push({ file: rel(f), line: i + 1, text: text.trim().slice(0, 140) });
    });
  }
  return hits;
}
const show = (h: Hit[]) => h.map((x) => `${x.file}:${x.line}  ${x.text}`);

describe('LG layout guard', () => {
  test('LG1 no numberOfLines (names and titles wrap, they never truncate)', () => {
    expect(show(scan(/numberOfLines/))).toEqual([]);
  });

  test('LG2 no fixed width on a text box', () => {
    // Fixed width is fine for icons, avatars, dots, bars and thumbnails: those lines name them or have no text.
    const hits = scan(/\bwidth:\s*\d{2,3}\b/, (t) => !/height|size|borderRadius|Icon|Avatar|thumb|dot|bar\b|swatch|ring|photo|image|Image|Arc|Art\b|Track|pill track/i.test(t) && !/(minWidth|maxWidth|borderWidth|strokeWidth)/.test(t.replace(/\bwidth:/, '')) );
    expect(show(hits)).toEqual([]);
  });

  test('LG3 no percentage-capped trail column next to a flex title', () => {
    expect(show(scan(/maxWidth:\s*'\d+%'/))).toEqual([]);
  });

  test('LG4 no ALL CAPS labels', () => {
    const caps = scan(/textTransform:\s*'uppercase'/);
    const lit = scan(/(['"`>])[A-Z][A-Z' ]{5,}[A-Z](['"`<])/, (t) => !/^\s*(import|export type|\/\/|\*)/.test(t) && !/\b(const|type)\s+[A-Z_]+\b/.test(t) && !/=\s*['"][A-Z_]+['"]/.test(t) && !/^\s*[A-Z_]+:/.test(t));
    expect(show([...caps, ...lit])).toEqual([]);
  });

  test('LG5 three or more flex:1 buttons in a row need flexWrap', () => {
    const bad: string[] = [];
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      const re = /<View style=\{\{([^}]*flexDirection:\s*'row'[^}]*)\}\}>([\s\S]*?)<\/View>/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(src))) {
        const btns = (m[2].match(/<(Btn|NavBtn)\b[^>]*\bflex\b/g) ?? []).length;
        if (btns >= 3 && !/flexWrap/.test(m[1]) && !/lg-allow/.test(m[0])) bad.push(`${rel(f)}: ${m[0].slice(0, 80).replace(/\n/g, ' ')}`);
      }
    }
    expect(bad).toEqual([]);
  });

  test('LG6 hero text uses fixed ink, not theme sub/ink', () => {
    const bad: string[] = [];
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      const re = /<Hero\b[\s\S]*?<\/Hero>/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(src))) {
        if (/lg-allow/.test(m[0])) continue;
        if (/color=\{c\.(sub|ink|tint)\}/.test(m[0])) bad.push(`${rel(f)}: ${m[0].match(/color=\{c\.\w+\}/)![0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
