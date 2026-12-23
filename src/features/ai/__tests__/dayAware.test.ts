import '@/features';
import { momLine, nudgesAt, openerFor, quietDay, type MomDay } from '../mom';
import type { DayNow } from '../dayNow';
import { planMom } from '../planner';
import { empty } from '../store';
import { runTool, type ToolCtx } from '../tools';
import { systemPrompt } from '../prompt';
import { addHabit } from '@/features/habits/actions';
import { useHabits } from '@/features/habits/store';
import { useTasks } from '@/features/tasks/store';
import { useToday } from '@/features/today/store';
import { addDays, dayKey, now } from '@/lib/time';

const kind = (k: DayNow['kind'], over: Partial<DayNow> = {}): DayNow => ({ kind: k, why: null, have: null, festivals: [], ...over });
const day = (p: Partial<MomDay> = {}): MomDay => ({ water: null, habits: [], gym: null, meals: [], asks: [], dueToday: 0, ...p });
const hi = { hi: true, heat: 'Roast me' as const };
const ctx = (over: Partial<ToolCtx> = {}): ToolCtx => ({ photos: {}, hide: [], confirm: async () => true, ...over });

describe('AI-Day Flick knows what day it is', () => {
  it('AI-Day-01 back home is arriving: asked once it is time, never "do a small one", quiet later', () => {
    const d = day({ habits: [{ name: 'Back home', time: 18 * 60 }] });
    expect(momLine(d, 19, hi)).toBe('Ghar pahunch gaye? Aate hi Back home tick kar dena.');
    for (let h = 18; h < 22; h++) expect(momLine(d, h, hi) ?? '').not.toMatch(/chhota|thoda/i);
    expect(nudgesAt(d, 21)).toEqual([]);
    expect(momLine(day({ habits: [{ name: 'Call Mom', time: 600 }] }), 11, { hi: true, heat: 'Straight' })).toBe('Mom ko phone kar le. Do minute bhi chalega.');
  });

  it('AI-Day-02 a fast is not asked about lunch, nor told to drink when it allows no water', () => {
    const d = day({ day: kind('Fasting', { why: 'Karwa Chauth', have: 'No water' }), water: { goal: 3000, drunk: 0 }, gym: 'Legs', meals: [{ meal: 'breakfast', from: 600 }, { meal: 'lunch', from: 840 }, { meal: 'dinner', from: 1260 }], habits: [{ name: 'Lunch', time: 780 }] });
    for (let h = 9; h < 24; h++) expect(nudgesAt(d, h).map((n) => n.id).filter((x) => /water|breakfast|lunch|gym|Lunch/.test(x))).toEqual([]);
    expect(momLine(d, 9, hi)).toContain('Karwa Chauth');
    expect(nudgesAt(d, 21).find((n) => n.id === 'meal:dinner')!.soft.hi).toContain('Vrat khola');
  });

  it('AI-Day-03 a sick day gets rest, a holiday gets no telling off, optional ones are never chased', () => {
    const open = { water: { goal: 3000, drunk: 0 }, dueToday: 4, gym: 'Push', habits: [{ name: 'Read', time: 540 }, { name: 'Medicine', time: 540 }] };
    expect(nudgesAt(day({ ...open, day: kind('Sick') }), 14).map((n) => n.id).sort()).toEqual(['habit:Medicine', 'rest', 'water']);
    expect(momLine(day({ water: { goal: 3000, drunk: 0 }, day: kind('Holiday') }), 18, hi)).not.toContain('Main pooch nahi rahi');
    expect(nudgesAt(day({ habits: [{ name: 'Read', time: 540, optional: true }] }), 14)).toEqual([]);
  });

  it('AI-Day-04 the evening brings the shopping list, unless it is switched off', () => {
    const d = day({ buy: ['Milk', 'Eggs', 'Atta', 'Soap'] });
    expect(momLine(d, 18, hi)).toBe('Bahar ho to lete aana: Milk, Eggs, Atta aur 1 aur cheez.');
    expect(nudgesAt(d, 18, ['lists'])).toEqual([]);
    expect(nudgesAt(d, 11)).toEqual([]);
  });

  it('AI-Day-05 a coming fast replaces the plain lines of that day', () => {
    const f = addDays(dayKey(), 2);
    const reqs = planMom({ ai: { ...empty(), consent: true, lang: 'Hinglish' } }, now(), () => day(), (d) => (d === f ? kind('Fasting', { why: 'Ekadashi', have: 'Fruit' }) : kind('Normal')));
    expect(reqs.filter((r) => r.key.endsWith(f))).toHaveLength(quietDay(kind('Fasting')).length);
    for (const r of reqs.filter((x) => x.when.type === 'daily')) expect(r.skip).toContain(f);
    expect(openerFor(kind('Normal'))).toBeNull();
    expect(openerFor(kind('Fasting', { why: 'Ekadashi' }), ['calendar'])!.en).not.toContain('Ekadashi');
  });

  it('AI-Day-06 the model reads the kind of day, what is off, what habits mean and what to buy', () => {
    const office = addHabit({ name: 'Office', time: 600, about: 'Desk job in the city' });
    addHabit({ name: 'Gym', time: 1100 });
    useToday.getState().setMode('Holiday');
    const p = systemPrompt({ at: now(), name: '', ai: empty() });
    expect(p).toContain('Kind of day: ');
    expect(p).toMatch(/Off today, do not ask about them: Office/);
    expect(p).toMatch(/Optional today, fine to leave open: Gym/);
    expect(p).toContain('Office: Desk job in the city');
    useToday.getState().setMode('Normal');
    expect(useHabits.getState().habits.some((h) => h.id === office)).toBe(true);
  });

  it('AI-Day-07 a reminder asks for a notification or an alarm, and sets what was picked', async () => {
    const input = { title: 'Call the bank', date: addDays(dayKey(), 1), time: '10:00' };
    expect((await runTool('add_reminder', input, ctx())).out).toMatch(/notification, or an alarm/);
    const choose = jest.fn(async () => 'Alarm');
    await runTool('add_reminder', input, ctx({ choose }));
    expect(choose).toHaveBeenCalledWith(expect.stringContaining('Call the bank'), ['Notification', 'Alarm']);
    expect(useTasks.getState().reminders.at(-1) ?? useTasks.getState().reminders[0]).toMatchObject({ title: 'Call the bank', style: 'Alarm' });
    expect((await runTool('add_reminder', input, ctx({ choose: async () => null }))).out).toMatch(/^Not done/);
    choose.mockClear();
    await runTool('add_reminder', { ...input, style: 'Notification' }, ctx({ choose }));
    expect(choose).not.toHaveBeenCalled();
  });

  it('AI-Day-08 it sets a day plan, saves a meaning and skips one day', async () => {
    const id = addHabit({ name: 'Read', time: 600 });
    const h = () => useHabits.getState().habits.find((x) => x.id === id)!;
    await runTool('plan_habit', { habit: 'Read', day_kinds: ['Fasting', 'Holiday'], need: 'Optional', means: 'Ten pages of any book' }, ctx());
    expect(h()).toMatchObject({ about: 'Ten pages of any book' });
    expect(h().easyIn).toEqual(expect.arrayContaining(['Fasting', 'Holiday']));
    expect((await runTool('plan_habit', { habit: 'Read', day_kinds: ['Normal'], need: 'Off' }, ctx())).out).toMatch(/^Not done/);
    expect((await runTool('skip_habit', { habit: 'Read' }, ctx())).did).toBe('Skipped today: Read');
    expect((await runTool('skip_habit', { habit: 'Read', undo: true }, ctx())).did).toBe('Back on today: Read');
  });
});
