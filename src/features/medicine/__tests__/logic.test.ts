import { makeDose, makeMed } from '../../../../test/factories';
import { atMin } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { allergyHit, courseError, currentLine, currentMeds, dayCount, expiryText, labelGapEnds, parseLabelNumber, progressOf, purposeAfterFor, sectionOf, seeDoctor, sickMatches, trailOf } from '../logic';
import { monthEnd } from '../store';

const NOW = '2026-12-10T10:00';
beforeEach(() => { useTestClock(NOW, 'UTC'); });
const at = (day: string, hhmm: string) => atMin(day, Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)), 'UTC');
const T = '2026-12-10';

describe('sections and trails', () => {
  it('GLOW-Medicine-02 an expired medicine is in the first section with trail Expired', () => {
    const m = makeMed({ expiry: '2026-12-09' });
    expect(sectionOf(m, T)).toBe('replace');
    expect(trailOf(m, T)).toBe('Expired');
  });
  it('GLOW-Medicine-03 low stock far from expiry is Running low with "2 left"', () => {
    const m = makeMed({ expiry: '2027-01-19', stock: 2, lowMark: 3 });
    expect(sectionOf(m, T)).toBe('low');
    expect(trailOf(m, T)).toBe('2 left');
  });
  it('GLOW-Medicine-04 expiry today reads Today', () => {
    expect(trailOf(makeMed({ expiry: T }), T)).toBe('Today');
  });
  it('GLOW-Medicine-05 a month expiry shows the month and expires on its last day', () => {
    const m = makeMed({ expiry: monthEnd(2028, 2), expiryPrecision: 'month' });
    expect(m.expiry).toBe('2028-02-29');
    expect(expiryText(m)).toBe('Feb 2028');
  });
  it('GLOW-Medicine-06 a prescribed course that ended is in the first section', () => {
    const m = makeMed({ prescribed: true, course: { startsOn: '2026-11-20', endsOn: '2026-12-03' } });
    expect(sectionOf(m, T)).toBe('replace');
  });
  it('GLOW-Medicine-07 expired and low stock is listed once, in the first section', () => {
    expect(sectionOf(makeMed({ expiry: '2026-12-01', stock: 1 }), T)).toBe('replace');
  });
});

describe('doses', () => {
  it('GLOW-Health-08 three reminder times with one dose logged reads 1 of 3', () => {
    const m = makeMed({ remindTimes: [480, 780, 1200] });
    const p = progressOf(m, [makeDose({ medId: m.id, at: at(T, '08:05') })], T);
    expect(p).toMatchObject({ planned: 3, taken: 1, done: false });
  });
  it('GLOW-Health-09 one time and a dose at 9:02 is done', () => {
    const m = makeMed({ remindTimes: [540] });
    const p = progressOf(m, [makeDose({ medId: m.id, at: at(T, '09:02') })], T);
    expect(p.done).toBe(true);
    expect(p.lastAt).toBe(at(T, '09:02'));
  });
  it('an undone dose (tombstone) does not count', () => {
    const m = makeMed({ remindTimes: [540] });
    expect(progressOf(m, [makeDose({ medId: m.id, at: at(T, '09:02'), deletedAt: 5 })], T).taken).toBe(0);
  });
});

describe('MedAdd validation and allergy', () => {
  it('GLOW-MedAdd-04 gap abc and 0 are errors, 6 is fine', () => {
    expect(parseLabelNumber('abc').ok).toBe(false);
    expect(parseLabelNumber('0').ok).toBe(false);
    expect(parseLabelNumber('6')).toEqual({ ok: true, value: 6 });
    expect(parseLabelNumber('')).toEqual({ ok: true, value: null });
  });
  it('GLOW-MedAdd-05 a course that ends before it starts is refused', () => {
    expect(courseError({ startsOn: '2026-12-10', endsOn: '2026-12-01' })).toBe('The course ends before it starts.');
    expect(courseError({ startsOn: '2026-12-01', endsOn: '2026-12-10' })).toBeNull();
  });
  it('GLOW-MedAdd-13 an allergy matches an ingredient by whole words', () => {
    expect(allergyHit(['penicillin'], { name: 'Amoxil', ingredients: ['penicillin v'] })).toBe('penicillin');
  });
  it('GLOW-MedAdd-14 "pen" does not match "pencil lead"', () => {
    expect(allergyHit(['pen'], { name: 'x', ingredients: ['pencil lead'] })).toBeNull();
  });
});

describe('sickMatches', () => {
  const base = { symptoms: ['Fever' as const], dose: '1 tablet' };
  const run = (meds: ReturnType<typeof makeMed>[], doses: ReturnType<typeof makeDose>[] = [], allergies: string[] = [], symptom: 'Fever' | 'Acidity' | 'Other' = 'Fever') =>
    sickMatches(symptom, meds, doses, allergies, atMin(T, 600, 'UTC'));

  it('GLOW-Sick-15 a medicine with no dose text is never suggested', () => {
    const r = run([makeMed({ symptoms: ['Fever'], dose: '' })]);
    expect(r.shown).toEqual([]);
    expect(r.hidden).toHaveLength(1);
  });
  it('GLOW-Sick-16 expired and empty stock are hidden, unknown stock is allowed', () => {
    const r = run([makeMed({ ...base, expiry: '2026-12-01' }), makeMed({ ...base, stock: 0 }), makeMed({ ...base, stock: null, name: 'ok' })]);
    expect(r.shown.map((m) => m.name)).toEqual(['ok']);
    expect(r.hidden).toHaveLength(2);
  });
  it('GLOW-Sick-17 prescription with no course is hidden', () => {
    expect(run([makeMed({ ...base, prescribed: true })]).shown).toEqual([]);
  });
  it('GLOW-Sick-18 prescription inside its course is allowed', () => {
    expect(run([makeMed({ ...base, prescribed: true, course: { startsOn: '2026-12-08', endsOn: '2026-12-14' } })]).shown).toHaveLength(1);
  });
  it('GLOW-Sick-19 an allergy hides the medicine with a reason', () => {
    const r = run([makeMed({ ...base, ingredients: ['penicillin v'] })], [], ['penicillin']);
    expect(r.shown).toEqual([]);
    expect(r.hidden[0].reason).toBe('Matches an allergy on your card.');
  });
  it('GLOW-Sick-20 a shared ingredient with a dose in the last 24 hours hides the second medicine', () => {
    const a = makeMed({ ...base, name: 'A', ingredients: ['paracetamol'] });
    const b = makeMed({ ...base, name: 'B', ingredients: ['paracetamol'] });
    const r = run([a, b], [makeDose({ medId: a.id, at: at(T, '07:00') })]);
    expect(r.hidden.find((h) => h.med.name === 'B')?.reason).toBe('Shares an ingredient with a dose from the last 24 hours.');
    expect(r.shown.map((m) => m.name)).toEqual(['A']);
  });
  it('GLOW-Sick-21 four doses with a max of 4 hides it', () => {
    const m = makeMed({ ...base, maxDoses: 4 });
    const doses = [1, 2, 3, 4].map((h) => makeDose({ medId: m.id, at: at(T, `0${h}:00`) }));
    const r = run([m], doses);
    expect(r.hidden[0].reason).toBe('At your daily maximum.');
  });
  it('GLOW-Sick-22 untagged "Folic acid" never matches Acidity', () => {
    const r = run([makeMed({ purpose: 'Folic acid', dose: '1' })], [], [], 'Acidity');
    expect(r.shown).toEqual([]);
    expect(r.hidden).toEqual([]);
  });
  it('GLOW-Sick-13 Other never lists a medicine', () => {
    expect(run([makeMed({ ...base })], [], [], 'Other')).toEqual({ shown: [], hidden: [] });
  });
});

describe('seeDoctor, label gap and day count', () => {
  const start = at('2026-12-07', '10:00');
  const ill = { symptom: 'Fever' as const, startedAt: start, endedAt: null, worse: false };
  it('GLOW-Sick-09 fever at 71 h 59 m is false, at 72 h is true', () => {
    expect(seeDoctor(ill, start + 72 * 3_600_000 - 60_000)).toBe(false);
    expect(seeDoctor(ill, start + 72 * 3_600_000)).toBe(true);
  });
  it('GLOW-Sick-10 a fever 10 hours old that is getting worse says see a doctor', () => {
    expect(seeDoctor({ ...ill, worse: true }, start + 10 * 3_600_000)).toBe(true);
  });
  it('GLOW-Sick-11 acidity five days old does not trigger the fever rule', () => {
    expect(seeDoctor({ ...ill, symptom: 'Acidity' }, start + 5 * 86_400_000)).toBe(false);
  });
  it('GLOW-Sick-24 a dose at 09:10 with a 6 hour label gap ends at 3:10 pm', () => {
    const r = labelGapEnds(at(T, '09:10'), 6);
    expect(r?.at).toBe(at(T, '15:10'));
    expect(r?.line).toBe('Your label gap ends at 3:10 pm');
    expect(r?.line).not.toMatch(/safe/i);
  });
  it('GLOW-Sick-25 no gap saved gives nothing', () => {
    expect(labelGapEnds(at(T, '09:10'), null)).toBeNull();
    expect(labelGapEnds(null, 6)).toBeNull();
  });
  it('GLOW-Sick-32 the day count uses local calendar days, the 72 hour rule uses elapsed time', () => {
    expect(dayCount(at('2026-12-09', '23:00'), at(T, '02:00'))).toBe(2);
    expect(dayCount(at(T, '08:00'), at(T, '20:00'))).toBe(1);
  });
});

describe('currentMeds', () => {
  const now = at(T, '10:00');
  it('GLOW-Emergency-10 lists an active medicine with its dose and skips expired and idle ones', () => {
    const a = makeMed({ name: 'Active', dose: '1 tablet', remindTimes: [480] });
    const e = makeMed({ name: 'Old', remindTimes: [480], expiry: '2026-12-01' });
    const i = makeMed({ name: 'Idle' });
    expect(currentMeds([a, e, i], [], now).map(currentLine)).toEqual(['Active. 1 tablet']);
  });
  it('GLOW-Emergency-11 a prescription whose course includes today is listed with no reminder', () => {
    const m = makeMed({ name: 'Rx', prescribed: true, course: { startsOn: '2026-12-08', endsOn: '2026-12-14' } });
    expect(currentMeds([m], [], now)).toHaveLength(1);
  });
  it('a dose in the last 14 days counts, a tombstoned medicine does not', () => {
    const m = makeMed({ name: 'Dosed' });
    expect(currentMeds([m], [makeDose({ medId: m.id, at: now - 5 * 86_400_000 })], now)).toHaveLength(1);
    expect(currentMeds([{ ...m, deletedAt: 1 }], [], now)).toHaveLength(0);
  });
});

describe('purposeAfterFor', () => {
  it('MED-FOR-1 lowercases plain purposes and keeps names with capitals', () => {
    expect(purposeAfterFor('Fever and pain')).toBe('fever and pain');
    expect(purposeAfterFor('Vitamin D')).toBe('Vitamin D');
    expect(purposeAfterFor('ORS')).toBe('ORS');
  });
});
