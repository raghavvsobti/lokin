/**
 * The health safety contract HS-1 to HS-11 (docs/specs/glow.md). Each rule has at least one test here
 * or in test/screens/Sick.test.tsx. A failing test here is a safety regression, not a flaky test.
 */
import { makeDose, makeMed } from '../../../../test/factories';
import { useTestClock } from '../../../../test/clock';
import { atMin } from '@/lib/time';
import { currentMeds, labelGapEnds, seeDoctor, sickMatches } from '../logic';
import { planMedicine } from '../planners';
import { blankMed, empty } from '../store';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs') as { readFileSync(f: string, e: string): string; readdirSync(d: string): string[] };

const NOW = atMin('2026-12-10', 10 * 60, 'UTC');
const H = 3_600_000;
beforeEach(() => { useTestClock('2026-12-10T10:00:00', 'UTC'); });

/** Every user-facing string in a source file: quoted literals with a space, and JSX text between tags. */
function copyOf(file: string): string[] {
  const src = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const quoted = [...src.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]).filter((s) => /[a-z] [a-z]/i.test(s));
  const jsx = [...src.matchAll(/>([^<>{}]*[A-Za-z][^<>{}]*)</g)].map((m) => m[1].trim()).filter((s) => /[a-z] [a-z]/i.test(s));
  return [...quoted, ...jsx];
}
const BANNED = /\b(safe|safely|recommend\w*|you should take|you have|probably|likely|dose for you)\b|diagnos/i;
const HEALTH_FILES = [
  'src/app/Sick.tsx', 'src/app/Medicine.tsx', 'src/app/MedAdd.tsx', 'src/app/Emergency.tsx', 'src/app/glow.tsx', 'src/app/Body.tsx',
  'src/features/medicine/logic.ts', 'src/features/medicine/planners.ts', 'src/features/medicine/MedRow.tsx', 'src/features/medicine/actions.ts',
  'src/features/glow/emergency.ts',
];

describe('health safety contract', () => {
  it('GLOW-MedAdd-02 HS-1 no dose, gap or daily maximum is ever defaulted', () => {
    const b = blankMed();
    expect([b.dose, b.gapHours, b.maxDoses, b.gapText, b.maxDayText]).toEqual(['', null, null, '', '']);
    for (const f of ['src/app/MedAdd.tsx', 'src/features/medicine/store.ts']) {
      const src = fs.readFileSync(f, 'utf8');
      // A literal number or dose text assigned to a dose field outside the demo seed.
      const body = src.replace(/export const seed[\s\S]*?\n};\n/, '');
      expect({ f, hits: body.match(/\b(dose|gapHours|maxDoses)\s*:\s*(['"`][^'"`]+['"`]|[1-9]\d*)/g) }).toEqual({ f, hits: null });
    }
  });

  it('HS-1 the reminder shows the saved dose text verbatim, never a computed one', () => {
    const m = { ...makeMed({ name: 'Calpol', dose: '  2 x 5 ml  ', remindTimes: [480] }) };
    const [r] = planMedicine({ ...empty(), meds: [m] }, NOW);
    expect(r.body).toBe('From your label: 2 x 5 ml');
    const [none] = planMedicine({ ...empty(), meds: [makeMed({ name: 'Calpol', remindTimes: [480] })] }, NOW);
    expect(none.body).not.toMatch(/\d/);
  });

  it('HS-2 a medicine with no saved dose is never suggested, with or without whitespace', () => {
    const meds = [makeMed({ name: 'A', symptoms: ['Fever'], dose: '' }), makeMed({ name: 'B', symptoms: ['Fever'], dose: '   ' })];
    const r = sickMatches('Fever', meds, [], [], NOW);
    expect(r.shown).toEqual([]);
    expect(r.hidden.map((h) => h.med.name)).toEqual(['A', 'B']);
  });

  it('HS-3 a dose of another medicine with the same name counts as a shared ingredient when no ingredient was copied', () => {
    const crocin = makeMed({ name: 'Paracetamol', symptoms: ['Fever'], dose: '1 tablet' });
    const other = makeMed({ name: 'Paracetamol', dose: '1 tablet' });
    const r = sickMatches('Fever', [crocin, other], [makeDose({ medId: other.id, medName: other.name, at: NOW - 3 * H })], [], NOW);
    expect(r.shown).toEqual([]);
    expect(r.hidden[0].reason).toBe('Shares an ingredient with a dose from the last 24 hours.');
  });

  it('HS-3 a dose of a deleted medicine still hides a medicine that shares its ingredient', () => {
    const gone = { ...makeMed({ name: 'Dolo', ingredients: ['paracetamol'] }), deletedAt: NOW - H };
    const m = makeMed({ name: 'Crocin', ingredients: ['Paracetamol'], symptoms: ['Fever'], dose: '1 tablet' });
    const r = sickMatches('Fever', [gone, m], [makeDose({ medId: gone.id, medName: 'Dolo', at: NOW - 2 * H })], [], NOW);
    expect(r.shown).toEqual([]);
  });

  it('HS-3 a dose stamped in the future (clock moved back) still counts toward the daily maximum', () => {
    const m = makeMed({ name: 'Antacid', symptoms: ['Acidity'], dose: '2 tablets', maxDoses: 1 });
    const r = sickMatches('Acidity', [m], [makeDose({ medId: m.id, medName: m.name, at: NOW + H })], [], NOW);
    expect(r.hidden[0]?.reason).toBe('At your daily maximum.');
  });

  it('HS-3 a dose 24 hours old no longer counts, one just under does', () => {
    const m = makeMed({ name: 'Antacid', symptoms: ['Acidity'], dose: '2 tablets', maxDoses: 1 });
    expect(sickMatches('Acidity', [m], [makeDose({ medId: m.id, at: NOW - 24 * H })], [], NOW).shown).toHaveLength(1);
    expect(sickMatches('Acidity', [m], [makeDose({ medId: m.id, at: NOW - 24 * H + 1 })], [], NOW).shown).toHaveLength(0);
  });

  it('HS-3 an undone (tombstoned) dose does not count', () => {
    const m = makeMed({ name: 'Antacid', symptoms: ['Acidity'], dose: '2 tablets', maxDoses: 1 });
    const d = { ...makeDose({ medId: m.id, at: NOW - H }), deletedAt: NOW };
    expect(sickMatches('Acidity', [m], [d], [], NOW).shown).toHaveLength(1);
  });

  it('HS-6 a fever at exactly 72 hours says see a doctor, an ended one never does', () => {
    expect(seeDoctor({ symptom: 'Fever', startedAt: NOW - 72 * H, endedAt: null, worse: false }, NOW)).toBe(true);
    expect(seeDoctor({ symptom: 'Fever', startedAt: NOW - 80 * H, endedAt: NOW - H, worse: true }, NOW)).toBe(false);
  });

  it('HS-7 the symptom Other never suggests a medicine, even one tagged for every symptom', () => {
    const m = makeMed({ name: 'X', dose: '1', symptoms: ['Fever', 'Acidity'] });
    expect(sickMatches('Other', [m], [], [], NOW)).toEqual({ shown: [], hidden: [] });
  });

  it('GLOW-Sick-29 HS-8 no banned word in any health screen copy (strings and JSX text)', () => {
    for (const f of HEALTH_FILES) {
      const hits = copyOf(f).filter((s) => BANNED.test(s) && s !== 'It does not diagnose.' && !s.includes('It does not diagnose. See a doctor'));
      expect({ f, hits }).toEqual({ f, hits: [] });
    }
  });

  it('HS-8 the label gap line never says safe and is omitted without a dose or a gap', () => {
    expect(labelGapEnds(NOW, 6)?.line).toMatch(/^Your label gap ends at /);
    expect(labelGapEnds(null, 6)).toBeNull();
    expect(labelGapEnds(NOW, null)).toBeNull();
  });

  it('GLOW-MedAdd-08 HS-9 one daily request per time, on the medicine channel, ringing in quiet hours, exact', () => {
    const m = makeMed({ name: 'Metformin', dose: '1 tablet', remindTimes: [480, 1200] });
    const out = planMedicine({ ...empty(), meds: [m] }, NOW);
    expect(out.map((r) => r.key)).toEqual([`medicine:${m.id}:480`, `medicine:${m.id}:1200`]);
    for (const r of out) {
      expect(r).toMatchObject({ kind: 'medicine', channel: 'medicine', quiet: 'bypass', exact: true, when: { type: 'daily' } });
      expect(r.publicTitle).toBe('Medicine reminder');
    }
  });

  it('GLOW-MedAdd-11 HS-9 a finished prescription course and a deleted medicine schedule nothing', () => {
    const ended = makeMed({ name: 'Amoxicillin', remindTimes: [480], prescribed: true, course: { startsOn: '2026-11-20', endsOn: '2026-12-03' } });
    const deleted = { ...makeMed({ name: 'Old', remindTimes: [480] }), deletedAt: NOW };
    expect(planMedicine({ ...empty(), meds: [ended, deleted] }, NOW)).toEqual([]);
  });

  it('HS-9 a course that starts later skips the days before it', () => {
    const m = makeMed({ name: 'Course', remindTimes: [480], prescribed: true, course: { startsOn: '2026-12-12', endsOn: '2026-12-14' } });
    const [r] = planMedicine({ ...empty(), meds: [m] }, NOW);
    expect(r.skip).toEqual(expect.arrayContaining(['2026-12-10', '2026-12-11', '2026-12-15']));
    expect(r.skip).not.toContain('2026-12-12');
  });

  it('HS-10 no health feature talks to the network', () => {
    const dirs = ['src/features/medicine', 'src/features/glow'];
    for (const d of dirs) {
      for (const f of fs.readdirSync(d).filter((x) => /\.tsx?$/.test(x))) {
        expect({ f, net: /\bfetch\(|XMLHttpRequest|https?:\/\//.test(fs.readFileSync(`${d}/${f}`, 'utf8')) }).toEqual({ f, net: false });
      }
    }
  });

  it('HS-11 the red flag list and the 72 hour rule are pinned: changing them needs clinical review', () => {
    const src = fs.readFileSync('src/app/Sick.tsx', 'utf8');
    expect(src).toContain("'Chest pain, trouble breathing, fainting, swelling of the face or throat, a drooping face, weak arm or slurred speech, heavy bleeding, or a fever in a baby under 3 months.'");
    expect(seeDoctor({ symptom: 'Fever', startedAt: NOW - 72 * H + 1, endedAt: null, worse: false }, NOW)).toBe(false);
  });

  it('GLOW-Emergency-10 current medicine never lists an expired or deleted medicine', () => {
    const expired = makeMed({ name: 'Old', remindTimes: [480], expiry: '2026-12-01' });
    const deleted = { ...makeMed({ name: 'Gone', remindTimes: [480] }), deletedAt: NOW };
    expect(currentMeds([expired, deleted], [], NOW)).toEqual([]);
  });
});
