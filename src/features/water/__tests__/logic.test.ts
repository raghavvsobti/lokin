import { advance, useTestClock } from '../../../../test/clock';
import { atMin, dayKey, now } from '@/lib/time';
import { registry } from '@/lib/registry';
import { setLocale } from '../../../../test/mocks';
import { addButtons, avgMl, fill, goalOn, leftText, planWater, stepGoal, validateSize, waterOn, waterStep } from '../logic';
import { migrate2, useWater, type WaterEntry } from '../store';
import { litres } from '@/lib/format';

const entry = (day: string, ml: number, o: Partial<WaterEntry> = {}): WaterEntry => ({ id: `${day}${ml}${Math.random()}`, createdAt: 0, updatedAt: 0, deletedAt: null, ml, at: 0, day, source: 'app', ...o });

beforeEach(() => { registry.resetAll(); });

describe('water totals and goals', () => {
  it('GLOW-Water-01 sums only the live entries of that day', () => {
    const list = [entry('2026-12-09', 250), entry('2026-12-10', 500), entry('2026-12-10', 300, { deletedAt: 5 })];
    expect(waterOn(list, '2026-12-10')).toBe(500);
  });
  it('GLOW-Water-02 the goal in force follows the history', () => {
    const h = [{ from: '2026-12-01', goalMl: 2500 }, { from: '2026-12-10', goalMl: 3000 }];
    expect(goalOn(h, '2026-12-09')).toBe(2500);
    expect(goalOn(h, '2026-12-10')).toBe(3000);
    expect(goalOn([], '2026-12-10')).toBeNull();
  });
  it('GLOW-Water-08 a 2,100 ml bottle is refused with the range line', () => {
    expect(validateSize('Bottle', 2100)).toEqual({ ok: false, error: 'Pick 0.5 to 2 L.' });
    expect(validateSize('Bottle', 2000).ok).toBe(true);
  });
  it('GLOW-Water-09 a glass of 149 is refused and 150 saved', () => {
    expect(validateSize('Glass', 149)).toEqual({ ok: false, error: 'Pick 150 to 400 ml.' });
    expect(validateSize('Glass', 150)).toEqual({ ok: true, ml: 150 });
  });
  it('GLOW-Water-10 and 11 the goal stops at 0.5 L and 5 L', () => {
    expect(stepGoal(500, -1)).toBe(500);
    expect(stepGoal(5000, 1)).toBe(5000);
    expect(stepGoal(2500, 1)).toBe(2750);
  });
  it('GLOW-Water-13 1.3 L drunk of 2.5 L with a 1 L bottle is 1.25 bottles to go', () => {
    expect(leftText(2500, 1300, 1000, 'Bottle')).toBe('1.25 bottles to go');
    expect(leftText(2500, 2250, 1000, 'Bottle')).toBe('0.25 bottles to go');
    expect(leftText(2500, 2000, 250, 'Glass')).toBe('2 glasses to go');
  });
  it('GLOW-Water-14 at or above the goal says Hydrated and the fill is clamped', () => {
    expect(leftText(2500, 2500, 1000, 'Bottle')).toBe('Hydrated. Iconic.');
    expect(leftText(2500, 3100, 1000, 'Bottle')).toBe('Hydrated. Iconic.');
    expect(fill(2500, 3100)).toBe(1);
  });
  it('GLOW-X-01 a 750 ml bottle quick add is 188 ml everywhere', () => {
    expect(waterStep({ mode: 'Bottle', bottle: 750, glass: 250 })).toEqual({ ml: 188, label: '¼ bottle' });
    expect(waterStep({ mode: 'Glass', bottle: 750, glass: 200 })).toEqual({ ml: 200, label: '1 glass' });
  });
  it('the add buttons follow the mode', () => {
    expect(addButtons('Bottle').map((b) => b[0])).toEqual(['¼ bottle', '½ bottle', 'Full bottle']);
    expect(addButtons('Glass').map((b) => b[0])).toEqual(['Half glass', '1 glass', '2 glasses']);
  });
  it('the average covers complete days only', () => {
    const list = [entry('2026-12-09', 2000), entry('2026-12-08', 1000), entry('2026-12-10', 9000)];
    expect(avgMl(list, '2026-12-10', 7)).toBe(1500);
    expect(avgMl([], '2026-12-10', 7)).toBeNull();
  });
});

describe('water store', () => {
  it('GLOW-Health-03 undo removes exactly the newest entry of today as a tombstone', () => {
    useTestClock('2026-12-10T10:00', 'UTC');
    const a = useWater.getState().add(250);
    const b = useWater.getState().add(250);
    const undone = useWater.getState().undo();
    expect(undone?.id).toBe(b.id);
    const rows = useWater.getState().entries;
    expect(rows.find((e) => e.id === b.id)?.deletedAt).not.toBeNull();
    expect(rows.find((e) => e.id === a.id)?.deletedAt).toBeNull();
  });
  it('GLOW-Water-05 and 07 undo does nothing with no entry today, and never touches yesterday', () => {
    useTestClock('2026-12-10T10:00', 'UTC');
    expect(useWater.getState().undo()).toBeNull();
    useWater.getState().add(250, 'app', atMin('2026-12-09', 600, 'UTC'));
    expect(useWater.getState().undo()).toBeNull();
    expect(useWater.getState().entries[0].deletedAt).toBeNull();
  });
  it('GLOW-Water-06 two undos empty the day and a third does nothing', () => {
    useTestClock('2026-12-10T10:00', 'UTC');
    useWater.getState().add(250);
    useWater.getState().add(500);
    useWater.getState().undo();
    useWater.getState().undo();
    expect(useWater.getState().undo()).toBeNull();
    expect(waterOn(useWater.getState().entries, '2026-12-10')).toBe(0);
  });
  it('GLOW-Water-19 an entry at 23:59:59 stays on its day after midnight', () => {
    useTestClock('2026-12-10T23:59:59', 'UTC');
    useWater.getState().add(250);
    advance(6000);
    expect(dayKey()).toBe('2026-12-11');
    expect(waterOn(useWater.getState().entries, '2026-12-10')).toBe(250);
    expect(waterOn(useWater.getState().entries, dayKey())).toBe(0);
  });
  it('GLOW-Water-20 the day is the local date at write on a DST change day', () => {
    useTestClock('2026-03-08T23:30', 'America/New_York');
    const e = useWater.getState().add(250);
    expect(e.day).toBe('2026-03-08');
  });
  it('a goal change adds history from today and leaves past days alone', () => {
    useTestClock('2026-12-10T10:00', 'UTC');
    useWater.setState({ goalHistory: [{ from: '2026-12-01', goalMl: 2500 }] });
    useWater.getState().setGoal(3000);
    expect(goalOn(useWater.getState().goalHistory, '2026-12-09')).toBe(2500);
    expect(goalOn(useWater.getState().goalHistory, '2026-12-10')).toBe(3000);
  });
  it('GLOW-Water-25 3,000 entries sum in under 20 ms', () => {
    const list = Array.from({ length: 3000 }, (_, i) => entry(`2026-${String((i % 12) + 1).padStart(2, '0')}-10`, 250));
    const t0 = performance.now();
    waterOn(list, '2026-12-10');
    expect(performance.now() - t0).toBeLessThan(20);
  });
  it('GLOW-Water-22 and GLOW-Health-15 de-DE shows 1,25 L', () => {
    setLocale({ languageTag: 'de-DE', regionCode: 'DE' });
    expect(litres(1250)).toBe('1,25 L');
  });
});

describe('water reminders', () => {
  it('GLOW-Water-15 plans one shots every 90 minutes for today, then tomorrow from 9 am', () => {
    const at = useTestClock('2026-12-10T10:00', 'UTC');
    const plan = planWater({ remind: { on: true, start: 540, end: 1200, gapMin: 90 }, entries: [], goalHistory: [] }, at);
    const hm = (ms: number) => new Date(ms).toISOString().slice(11, 16);
    expect(plan.filter((p) => p.day === '2026-12-10').map((p) => hm(p.at))).toEqual(['10:30', '12:00', '13:30', '15:00', '16:30', '18:00', '19:30']);
    expect(hm(plan.find((p) => p.day === '2026-12-11')!.at)).toBe('09:00');
  });
  it('GLOW-Water-16 once the goal is met nothing more is planned for today', () => {
    const at = useTestClock('2026-12-10T14:00', 'UTC');
    const plan = planWater({ remind: { on: true, start: 540, end: 1200, gapMin: 90 }, entries: [entry('2026-12-10', 2600)], goalHistory: [] }, at);
    expect(plan.every((p) => p.day === '2026-12-11')).toBe(true);
  });
  it('reminders off plan nothing, and the body reads the live total', () => {
    const at = useTestClock('2026-12-10T10:00', 'UTC');
    expect(planWater({ remind: { on: false, start: 540, end: 1200, gapMin: 90 }, entries: [], goalHistory: [] }, at)).toEqual([]);
    const plan = planWater({ remind: { on: true, start: 540, end: 1200, gapMin: 90 }, entries: [entry('2026-12-10', 1200)], goalHistory: [] }, at);
    expect(plan[0].body).toBe('1.2 L so far. A glass now?');
  });
});

describe('water migration', () => {
  it('GLOW-Water-M1 the untouched v1 sample 1.25 L is dropped', () => {
    const out = migrate2({ mode: 'Bottle', bottle: 1000, glass: 250, goal: 2500, day: '2026-12-10', ml: 1250, log: [] }, { now: now() }) as { entries: unknown[] };
    expect(out.entries).toEqual([]);
  });
  it('GLOW-Water-M2 a v1 log becomes entries and a custom goal keeps its history', () => {
    const out = migrate2({ mode: 'Glass', bottle: 750, glass: 200, goal: 3000, day: '2026-12-10', ml: 700, log: [200, 500] }, { now: atMin('2026-12-10', 1200, 'UTC') }) as unknown as { entries: WaterEntry[]; goalHistory: unknown[]; mode: string };
    expect(out.entries.map((e) => e.ml)).toEqual([200, 500]);
    expect(out.mode).toBe('Glass');
    expect(out.goalHistory).toHaveLength(1);
  });
});
