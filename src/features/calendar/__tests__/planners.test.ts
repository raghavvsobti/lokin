import { registry } from '@/lib/registry';
import { create } from '@/lib/record';
import { activeTz, addDays, atMin, dayKey, minOf } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { CALENDAR_CAP, firstReminderPassed, planCalendar, planFastPings, planPings, reminderMoment } from '../planners';
import { useCalendar, empty, type CalEvent, type FastRule } from '../store';
import { EKADASHI } from '../store';

const NOW = Date.UTC(2026, 11, 10, 6, 30, 0); // 12:00 in Kolkata
const ev = (o: Partial<CalEvent> = {}): CalEvent =>
  create<CalEvent>({ kind: 'Plan', title: 'Dentist', date: '2026-12-14', time: 540, tz: null, repeat: 'Never', exdates: [], remind: 'At the time', vaultDocId: null, ...o }, NOW);
const ats = (r: ReturnType<typeof planPings>) => r.map((x) => (x.when.type === 'once' ? x.when.at : 0));

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T12:00:00', 'Asia/Kolkata');
});

describe('planPings', () => {
  it('SQUAD-EventAdd-12 a weekly event with Evening before gets 8 pings at 20:00 the evening before', () => {
    const out = planPings(ev({ date: '2026-12-14', repeat: 'Every week', remind: 'Evening before' }), NOW);
    expect(out).toHaveLength(8);
    const times = ats(out);
    times.forEach((t, i) => expect(t).toBe(atMin(addDays('2026-12-13', i * 7), 20 * 60)));
    out.forEach((r) => expect(minOf(ats([r])[0]!)).toBe(20 * 60));
  });

  it('SQUAD-EventAdd-13 a daily event that starts in three months first rings three months out', () => {
    const out = planPings(ev({ date: '2027-03-10', repeat: 'Every day' }), NOW);
    expect(out).toHaveLength(0);
    // Inside the look ahead window of the engine it starts on its first day, never today.
    const soon = planPings(ev({ date: '2026-12-30', repeat: 'Every day' }), NOW);
    expect(soon).toHaveLength(14);
    expect(dayKey(ats(soon)[0]!)).toBe('2026-12-30');
    const later = planPings(ev({ date: '2027-03-10', repeat: 'Every day' }), atMin('2027-03-01', 600));
    expect(dayKey(ats(later)[0]!)).toBe('2027-03-10');
  });

  it('SQUAD-EventAdd-14 a reminder moment already past is skipped and the first one is flagged', () => {
    const e = ev({ date: '2026-12-10', time: 600, remind: 'At the time' }); // 10:00, now is 12:00
    expect(planPings(e, NOW)).toEqual([]);
    expect(firstReminderPassed(e, NOW)).toBe(true);
    expect(firstReminderPassed(ev({ date: '2026-12-14' }), NOW)).toBe(false);
    expect(firstReminderPassed(ev({ date: '2026-12-10', remind: 'None' }), NOW)).toBe(false);
  });

  it('a repeating event skips the past one and keeps the rest', () => {
    const out = planPings(ev({ date: '2026-12-01', repeat: 'Every week', time: 600 }), NOW);
    expect(out).toHaveLength(8);
    expect(ats(out)[0]).toBe(atMin('2026-12-15', 600));
  });

  it('SQUAD-EventAdd-15 sixty daily events give at most 40 pings, nearest first', () => {
    const events = Array.from({ length: 60 }, (_, i) => ev({ id: `e${i}`, title: `E${i}`, date: '2026-12-11', repeat: 'Every day', time: 480 + i }));
    const out = planCalendar({ ...empty(), events }, NOW);
    expect(out).toHaveLength(CALENDAR_CAP);
    const t = ats(out);
    expect(t).toEqual([...t].sort((a, b) => a - b));
  });

  it('SQUAD-EventAdd-16 after a ping fires the list is topped up to the cap', () => {
    const events = Array.from({ length: 60 }, (_, i) => ev({ id: `e${i}`, title: `E${i}`, date: '2026-12-11', repeat: 'Every day', time: 480 + i }));
    const data = { ...empty(), events };
    const first = planCalendar(data, NOW);
    const later = planCalendar(data, ats(first)[0]! + 1);
    expect(later).toHaveLength(CALENDAR_CAP);
    expect(later.map((r) => r.key)).not.toContain(first[0]!.key);
  });

  it('SQUAD-EventAdd-18 with the Calendar ping kind off there is nothing to plan', () => {
    expect(planPings(ev(), NOW, { on: false })).toEqual([]);
    expect(planCalendar({ ...empty(), events: [ev()] }, NOW, { on: false })).toEqual([]);
  });

  it('SQUAD-EventAdd-19 a calendar ping is the calendar kind and opens Calendar', () => {
    const [r] = planPings(ev(), NOW);
    expect(r).toMatchObject({ kind: 'calendar', to: 'Calendar', title: 'Dentist' });
    expect(r!.kind).not.toBe('squad');
  });

  it('a deleted event, a None reminder and a blank title plan nothing', () => {
    expect(planPings({ ...ev(), deletedAt: 1 }, NOW)).toEqual([]);
    expect(planPings(ev({ remind: 'None' }), NOW)).toEqual([]);
    expect(planPings(ev({ title: ' ' }), NOW)).toEqual([]);
  });

  it('reminder moments: 1 hour before, evening before, morning of, all day at nine', () => {
    const at = (r: CalEvent['remind'], time: number | null = 600) => reminderMoment({ remind: r, time, tz: null }, '2026-12-14');
    expect(at('1 hour before')).toBe(atMin('2026-12-14', 540));
    expect(at('Evening before')).toBe(atMin('2026-12-13', 1200));
    expect(at('Morning of')).toBe(atMin('2026-12-14', 480));
    expect(at('At the time', null)).toBe(atMin('2026-12-14', 540));
    expect(at('None')).toBeNull();
  });

  it('a flight reminds at the time in its own zone', () => {
    expect(reminderMoment({ remind: 'At the time', time: 440, tz: 'Asia/Dubai' }, '2026-12-14')).toBe(atMin('2026-12-14', 440, 'Asia/Dubai'));
    expect(activeTz()).toBe('Asia/Kolkata');
  });

  it('SQUAD-EventAdd-17 a yearly event rings for the next three years', () => {
    expect(planPings(ev({ date: '2020-12-12', repeat: 'Every year', time: 600 }), NOW)).toHaveLength(3);
  });
});

describe('fast pings', () => {
  const rule = (o: Partial<FastRule> = {}) => create<FastRule>({ name: 'Ekadashi', basis: EKADASHI, have: 'Fruit', remind: true, ...o }, NOW);

  it('SQUAD-Fast-12 a rule with Remind me on gets pings for its next three fast days', () => {
    const out = planFastPings(rule(), { fastDates: [] }, NOW);
    expect(out).toHaveLength(3);
    expect(out[0]).toMatchObject({ kind: 'calendar', title: 'Ekadashi tomorrow', body: 'Fruit and water.', to: 'Fast' });
    expect(out[0]!.params).toMatchObject({ id: expect.any(String), raw: expect.any(String) });
    out.forEach((r) => expect(minOf((r.when as { at: number }).at, 'Asia/Kolkata')).toBe(1200));
  });

  it('a rule with Remind me off plans nothing', () => {
    expect(planFastPings(rule({ remind: false }), { fastDates: [] }, NOW)).toEqual([]);
  });

  it('SQUAD-Fast-13 a calendar nobody opened for 30 days is planned again from now', () => {
    const month = NOW + 30 * 86400000;
    const out = planFastPings(rule(), { fastDates: [] }, month);
    expect(out).toHaveLength(3);
    expect(dayKey(ats(out)[0]!) > dayKey(month)).toBe(true);
  });

  it('SQUAD-Fast-14 after a ping is delivered the next fast gets one', () => {
    const first = planFastPings(rule(), { fastDates: [] }, NOW);
    const after = planFastPings(rule(), { fastDates: [] }, ats(first)[0]! + 1);
    expect(after).toHaveLength(3);
    expect(after.map((r) => r.key)).not.toContain(first[0]!.key);
    expect(after[2]!.key).not.toBe(first[2]!.key);
  });

  it('events and fasts share the cap', () => {
    const useData = { ...empty(), events: [ev()], fasts: [rule()] };
    expect(planCalendar(useData, NOW).map((r) => r.to).sort()).toEqual(['Calendar', 'Fast', 'Fast', 'Fast']);
  });

  it('the store seeds nothing on a fresh install', () => {
    expect(useCalendar.getState().events).toEqual([]);
    expect(useCalendar.getState().fasts).toEqual([]);
  });
});
