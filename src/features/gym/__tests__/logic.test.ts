import { atMin } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { registry } from '@/lib/registry';
import { checkReps, checkRest, checkSets, checkWeightKg, daysTrained, fromKg, gymBest, gymStreak, lastTime, lastTimeText, parseDayParam, parseSetsReps, planRest, staleSession, toKg, typicalMinutes, weekStats, weight } from '../logic';
import { activeOf, migrate2, planFrom, TEMPLATE, useGym, type GymSession, type PlanDay } from '../store';

let n = 0;
const sess = (date: string, o: Partial<GymSession> = {}): GymSession => ({
  id: `s${++n}`, createdAt: 0, updatedAt: 0, deletedAt: null, date, dayIndex: 0, type: 'Pull', startedAt: atMin(date, 420, 'UTC'), endedAt: atMin(date, 470, 'UTC'), status: 'done', sets: [], restEndsAt: null, restNext: '', ...o,
});
const T = '2026-12-10'; // Thursday
const ppl: PlanDay[] = planFrom(TEMPLATE.PPL); // Sunday (index 6) is rest
beforeEach(() => { registry.resetAll(); useTestClock('2026-12-10T10:00', 'UTC'); });

describe('plan stats', () => {
  it('GLOW-GymPlan-06 two finished Pull sessions give no typical duration', () => {
    expect(typicalMinutes([sess('2026-12-01'), sess('2026-12-02')], 'Pull')).toBeNull();
  });
  it('GLOW-GymPlan-07 Pull sessions of 40, 50 and 60 minutes give 50', () => {
    const mk = (d: string, min: number) => sess(d, { endedAt: atMin(d, 420 + min, 'UTC') });
    expect(typicalMinutes([mk('2026-12-01', 40), mk('2026-12-02', 50), mk('2026-12-03', 60)], 'Pull')).toBe(50);
  });
  it('GLOW-GymPlan-09 and GLOW-GymDay-20 two sessions on one Monday count one day', () => {
    const list = [sess('2026-12-07'), sess('2026-12-07')];
    expect(weekStats(list, ppl, T)).toEqual({ done: 1, planned: 6 });
    expect(daysTrained(list, '2026-12-07', '2026-12-13')).toBe(1);
  });
  it('GLOW-GymPlan-10 no sessions gives a streak of 0 even on a rest day', () => {
    expect(gymStreak([], ppl, '2026-12-13')).toBe(0);
  });
  it('GLOW-GymPlan-11 sessions Sat, Mon, Tue with a rest Sunday bridge, and today ahead does not break it', () => {
    // Wed 9 Dec, planned. Tue 8, Mon 7, Sun 6 (rest), Sat 5.
    const list = [sess('2026-12-05'), sess('2026-12-07'), sess('2026-12-08')];
    expect(gymStreak(list, ppl, '2026-12-09')).toBe(3);
  });
  it('GLOW-GymPlan-12 a missed planned Tuesday resets the streak to 0', () => {
    expect(gymStreak([sess('2026-12-07')], ppl, '2026-12-09')).toBe(0);
  });
  it('GLOW-GymPlan-13 Sick mode covering a missed Tuesday keeps the streak going', () => {
    expect(gymStreak([sess('2026-12-07')], ppl, '2026-12-09', (d) => d === '2026-12-08')).toBe(1);
  });
  it('GLOW-GymPlan-14 a heaviest set of 40 then 42.5 kg is +2.5 kg, +5.5 lb', () => {
    const s = (d: string, kg: number) => sess(d, { sets: [{ exerciseId: 'squat', index: 0, reps: 8, weightKg: kg, doneAt: 0 }] });
    const best = gymBest([s('2026-12-01', 40), s('2026-12-03', 42.5)]);
    expect(best).toEqual({ exerciseId: 'squat', gainKg: 2.5 });
    expect(weight(best!.gainKg, 'lb')).toBe('5.5 lb');
    expect(weight(best!.gainKg, 'kg')).toBe('2.5 kg');
  });
  it('GLOW-GymPlan-15 no gains give no best', () => {
    expect(gymBest([sess('2026-12-01')])).toBeNull();
  });
  it('GLOW-GymPlan-17 45 kg in lb mode reads 99 lb', () => expect(weight(45, 'lb')).toBe('99 lb'));
  it('an unfinished session is not a trained day', () => {
    expect(daysTrained([sess('2026-12-07', { status: 'active', endedAt: null })], '2026-12-07', '2026-12-13')).toBe(0);
  });
});

describe('gym sessions', () => {
  it('GLOW-GymDay-01 the first tick creates one active session', () => {
    const g = useGym.getState();
    g.tickSet(0, 'lat-pulldown', 0, { reps: 12, weightKg: 45 }, 90, 'Next set: Lat pulldown, set 2');
    const list = useGym.getState().sessions;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ status: 'active', date: '2026-12-10' });
    expect(list[0].sets[0]).toMatchObject({ reps: 12, weightKg: 45 });
    expect(list[0].restEndsAt).toBe(list[0].startedAt + 90_000);
  });
  it('GLOW-GymDay-02 a session started 23:50 finished at 00:10 keeps its start date and logs 20 minutes', () => {
    useTestClock('2026-12-10T23:50', 'UTC');
    useGym.getState().tickSet(0, 'squat', 0, { reps: 8, weightKg: 70 }, 90, '');
    const id = useGym.getState().sessions[0].id;
    useTestClock('2026-12-11T00:10', 'UTC');
    const fin = useGym.getState().finish(id)!;
    expect(fin.date).toBe('2026-12-10');
    expect(fin.status).toBe('done');
    expect(Math.round((fin.endedAt! - fin.startedAt) / 60_000)).toBe(20);
  });
  it('GLOW-GymDay-04 and 06 a tick stores planned numbers and an edit changes them', () => {
    const g = useGym.getState();
    g.tickSet(0, 'lat-pulldown', 0, { reps: 12, weightKg: 45 }, 90, '');
    const id = useGym.getState().sessions[0].id;
    g.editSet(id, 'lat-pulldown', 0, { reps: 10, weightKg: 47.5 });
    expect(useGym.getState().sessions[0].sets[0]).toMatchObject({ reps: 10, weightKg: 47.5 });
  });
  it('GLOW-GymDay-05 the last session weight is what a new tick stores', () => {
    const last = sess('2026-12-03', { sets: [{ exerciseId: 'lat-pulldown', index: 0, reps: 12, weightKg: 42.5, doneAt: 0 }] });
    expect(lastTime([last], 'lat-pulldown')).toEqual({ weightKg: 42.5, reps: 12 });
    expect(lastTimeText({ weightKg: 42.5, reps: 12 }, 'kg')).toBe('Last time 42.5 kg for 12');
    expect(lastTimeText(null, 'kg')).toBe('First time');
  });
  it('GLOW-GymDay-08 skipping the rest clears the end time', () => {
    useGym.getState().tickSet(0, 'squat', 0, { reps: 8, weightKg: 70 }, 90, '');
    const id = useGym.getState().sessions[0].id;
    useGym.getState().skipRest(id);
    expect(useGym.getState().sessions[0].restEndsAt).toBeNull();
  });
  it('GLOW-GymDay-07 a running rest plans a ring at its end, none once it has passed', () => {
    useGym.getState().tickSet(0, 'squat', 0, { reps: 8, weightKg: 70 }, 90, 'Next set: Squat, set 2');
    const s = useGym.getState().sessions[0];
    expect(planRest(s, s.startedAt)).toEqual({ at: s.startedAt + 90_000, body: 'Next set: Squat, set 2' });
    expect(planRest(s, s.startedAt + 91_000)).toBeNull();
  });
  it('GLOW-GymDay-13 reopening an undone finish makes the session active again', () => {
    useGym.getState().tickSet(0, 'squat', 0, { reps: 8, weightKg: 70 }, 90, '');
    const id = useGym.getState().sessions[0].id;
    useGym.getState().finish(id);
    expect(activeOf(useGym.getState().sessions)).toBeUndefined();
    useGym.getState().reopen(id);
    expect(activeOf(useGym.getState().sessions)?.id).toBe(id);
  });
  it('GLOW-GymDay-16 a bad day param means today (Thursday is 3)', () => {
    for (const p of ['abc', '9', '-1', undefined]) expect(parseDayParam(p, T)).toBe(3);
    expect(parseDayParam('5', T)).toBe(5);
  });
  it('GLOW-GymDay-19 a session open 14 hours asks to finish, ending at the last tick', () => {
    const open = sess('2026-12-10', { status: 'active', endedAt: null, startedAt: atMin('2026-12-10', 0, 'UTC'), sets: [{ exerciseId: 'a', index: 0, reps: 1, weightKg: 1, doneAt: atMin('2026-12-10', 60, 'UTC') }] });
    expect(staleSession(open, atMin('2026-12-10', 14 * 60, 'UTC'))).toEqual({ endAt: atMin('2026-12-10', 60, 'UTC') });
    expect(staleSession(open, atMin('2026-12-10', 5 * 60, 'UTC'))).toBeNull();
  });
});

describe('exercise fields', () => {
  it('GLOW-Exercise-07 sets and reps parse from 3x12, 3 x 12 and 3 × 12, a bare 12 is invalid', () => {
    for (const s of ['3x12', '3 x 12', '3 × 12']) expect(parseSetsReps(s)).toEqual({ sets: 3, reps: 12 });
    expect(parseSetsReps('12')).toBeNull();
  });
  it('GLOW-Exercise-08 sets 0 and 11 say pick 1 to 10', () => {
    expect(checkSets(0)).toEqual({ ok: false, error: 'Sets: pick 1 to 10.' });
    expect(checkSets(11).ok).toBe(false);
    expect(checkSets(3).ok).toBe(true);
  });
  it('GLOW-Exercise-09 reps 101, weight 501 and rest 9 each get their own message', () => {
    expect(checkReps(101)).toMatchObject({ ok: false, error: 'Reps: pick 1 to 100.' });
    expect(checkWeightKg(501)).toMatchObject({ ok: false, error: 'Weight: pick 0 to 500 kg.' });
    expect(checkRest(9)).toMatchObject({ ok: false, error: 'Pick 10 to 600 seconds.' });
  });
  it('GLOW-Exercise-10 45 lb is stored as 20.412 kg and reads back as 45 lb', () => {
    expect(toKg(45, 'lb')).toBe(20.412);
    expect(fromKg(20.412, 'lb')).toBe(45);
  });
  it('GLOW-GymPlanEdit-10 rest 9 and 601 error, 90 saves', () => {
    expect(checkRest(9).ok).toBe(false);
    expect(checkRest(601).ok).toBe(false);
    expect(checkRest(90).ok).toBe(true);
  });
});

describe('gym migration', () => {
  it('GLOW-Gym-M1 the untouched v1 sample plan and log go, nothing else changes', () => {
    const sampleCfg = { 'Lat pulldown': { sets: 3, reps: 12, kg: 45 } };
    const out = migrate2({ split: 'PPL', days: [], cfg: sampleCfg, rest: 90, units: 'kg', alarm: '6:50 am', session: null, log: [] }, { now: 5 }) as unknown as { sessions: unknown[]; cfg: Record<string, unknown> };
    expect(out.sessions).toEqual([]);
    expect(Object.keys(out.cfg)).toEqual(['lat-pulldown']);
  });
  it('GLOW-Gym-M2 a v1 workout becomes a done session with its weights, and names become ids', () => {
    const out = migrate2({
      split: 'Custom', days: [{ type: 'Pull', ex: ['Lat pulldown'] }], cfg: { 'Lat pulldown': { sets: 3, reps: 12, kg: 45 } }, rest: 60, units: 'lb', alarm: '6:50 am', session: null,
      log: [{ date: '2026-12-08', day: 1, type: 'Pull', minutes: 40, lifts: { 'Lat pulldown': { kg: 45, sets: 2 } } }],
    }, { now: 5 }) as unknown as { sessions: GymSession[]; days: PlanDay[]; units: string; defaultRestSec: number };
    expect(out.days[0].exercises).toEqual(['lat-pulldown']);
    expect(out.sessions[0]).toMatchObject({ date: '2026-12-08', status: 'done' });
    expect(out.sessions[0].sets).toHaveLength(2);
    expect(out.sessions[0].sets[0]).toMatchObject({ exerciseId: 'lat-pulldown', weightKg: 45, reps: 12 });
    expect(out.units).toBe('lb');
    expect(out.defaultRestSec).toBe(60);
  });
});

describe('one active session at a time', () => {
  it('a tick on another day never lands in an open session of a different day; the open one is finished and kept', () => {
    const g = useGym.getState();
    g.savePlan({ split: 'PPL', days: planFrom(TEMPLATE.PPL), defaultRestSec: 90, units: 'kg', alarmId: null });
    useGym.getState().tickSet(0, 'bench-press', 0, { reps: 8, weightKg: 50 }, 90, '');
    const first = activeOf(useGym.getState().sessions)!;
    expect(first.dayIndex).toBe(0);
    useGym.getState().tickSet(3, 'bench-press', 0, { reps: 8, weightKg: 52.5 }, 90, '');
    const s = useGym.getState().sessions;
    expect(s.find((x) => x.id === first.id)).toMatchObject({ status: 'done', sets: [expect.objectContaining({ weightKg: 50 })] });
    expect(activeOf(s, 3)?.sets).toEqual([expect.objectContaining({ weightKg: 52.5 })]);
    expect(s.filter((x) => x.status === 'active')).toHaveLength(1);
  });

  it('an open session with nothing ticked is dropped, not logged, when another day starts', () => {
    useGym.getState().savePlan({ split: 'PPL', days: planFrom(TEMPLATE.PPL), defaultRestSec: 90, units: 'kg', alarmId: null });
    useGym.getState().tickSet(0, 'bench-press', 0, { reps: 8, weightKg: 50 }, 90, '');
    useGym.getState().tickSet(0, 'bench-press', 0, { reps: 8, weightKg: 50 }, 90, ''); // untick
    useGym.getState().tickSet(1, 'lat-pulldown', 0, { reps: 12, weightKg: 45 }, 90, '');
    const s = useGym.getState().sessions;
    expect(s.filter((x) => x.status === 'done')).toHaveLength(0);
    expect(s.filter((x) => x.status === 'active').map((x) => x.dayIndex)).toEqual([1]);
  });
});
