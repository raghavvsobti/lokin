import '@/features';
import { router } from 'expo-router';
import { useLocalSearchParams } from 'expo-router';
import { BackHandler, Linking, PixelRatio, AccessibilityInfo, StyleSheet } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import Exercise from '@/app/Exercise';
import ExercisePick from '@/app/ExercisePick';
import GymDay from '@/app/GymDay';
import GymPlan from '@/app/GymPlan';
import GymPlanEdit from '@/app/GymPlanEdit';
import { useGymDraft } from '@/features/gym/draft';
import { byId } from '@/features/gym/library';
import { weekStats } from '@/features/gym/logic';
import { planFrom, TEMPLATE, useGym, type DayType, type GymSession } from '@/features/gym/store';
import { useToday } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';
import { ToastHost } from '@/ui';
import { act, fireEvent, renderScreen, screen } from '../render';
import { advance, useTestClock } from '../clock';

jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => undefined), deactivateKeepAwake: jest.fn(async () => undefined) }));

const params = useLocalSearchParams as jest.Mock;
const push = router.push as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  registry.resetAll();
  useGymDraft.getState().clear();
  useTestClock('2026-12-10T10:00:00', 'UTC'); // a Thursday
  params.mockReturnValue({});
});

const plan = (types: DayType[] = TEMPLATE.PPL) => useGym.getState().savePlan({ split: 'PPL', days: planFrom(types), defaultRestSec: 90, units: 'kg', alarmId: null });
const ppl = () => plan();
const doneSession = (date: string, dayIndex: number, type: DayType, over: Partial<GymSession> = {}): GymSession => ({
  id: `s-${date}`, createdAt: 1, updatedAt: 1, deletedAt: null, date, dayIndex, type, startedAt: atMin(date, 420), endedAt: atMin(date, 470), status: 'done',
  sets: [{ exerciseId: 'bench-press', index: 0, reps: 8, weightKg: 50, doneAt: atMin(date, 421) }], restEndsAt: null, restNext: '', ...over,
});
const addSessions = (...s: GymSession[]) => useGym.setState((d) => ({ sessions: [...d.sessions, ...s] }));
const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as object) as Record<string, number>;

describe('GymPlan', () => {
  it('GLOW-GymPlan-02 with no plan there are no week tiles and no stats', async () => {
    await renderScreen(<GymPlan />);
    expect(screen.getByText('No plan. No pressure.')).toBeTruthy();
    expect(screen.queryByLabelText(/^Monday, /)).toBeNull();
    expect(screen.queryByText('this week')).toBeNull();
    expect(screen.queryByText('day streak')).toBeNull();
  });

  it('GLOW-GymPlan-03 tapping the Friday tile opens GymDay with day 4', async () => {
    ppl();
    await renderScreen(<GymPlan />);
    await fireEvent.press(screen.getByLabelText('Friday, Pull'));
    expect(push).toHaveBeenCalledWith({ pathname: '/GymDay', params: { day: '4' } });
  });

  it('GLOW-GymPlan-04 a rest day tile does not navigate and announces "Rest day"', async () => {
    ppl();
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    await renderScreen(<GymPlan />);
    await fireEvent.press(screen.getByLabelText('Sunday, Rest'));
    expect(push).not.toHaveBeenCalled();
    expect(say).toHaveBeenCalledWith('Rest day');
  });

  it('GLOW-GymPlan-05 a long press on a tile opens GymPlanEdit on that day', async () => {
    ppl();
    await renderScreen(<GymPlan />);
    await fireEvent(screen.getByLabelText('Tuesday, Pull'), 'longPress');
    expect(push).toHaveBeenCalledWith({ pathname: '/GymPlanEdit', params: { day: '1' } });
  });

  it('GLOW-GymPlan-08 with Sick mode on a training day reads "Sick mode is on. Rest up." and offers Start anyway', async () => {
    ppl();
    useToday.setState({ mode: 'Sick', modeUntil: '2026-12-12' });
    await renderScreen(<GymPlan />);
    expect(screen.getByText('Sick mode is on. Rest up.')).toBeTruthy();
    expect(screen.queryByText('Start workout')).toBeNull();
    await fireEvent.press(screen.getByText('Start anyway'));
    expect(push).toHaveBeenCalledWith({ pathname: '/GymDay', params: { day: '3' } });
  });

  it('GLOW-GymPlan-16 the Exercise library row opens ExercisePick with no day, so it browses', async () => {
    ppl();
    await renderScreen(<GymPlan />);
    await fireEvent.press(screen.getByText('Exercise library'));
    expect(push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/ExercisePick' }));
    expect(push.mock.calls.at(-1)[0].params ?? {}).toEqual({});
  });

  it('GLOW-GymPlan-18 when the clock passes midnight from Tuesday to Wednesday the hero switches to Wednesday', async () => {
    ppl();
    useTestClock('2026-12-08T23:59:00', 'UTC'); // Tuesday: Pull
    await renderScreen(<GymPlan />);
    expect(screen.getByText('Pull day')).toBeTruthy();
    await act(async () => { advance(2 * 60_000); });
    expect(screen.getByText('Legs day')).toBeTruthy();
    expect(screen.queryByText('Pull day')).toBeNull();
  });

  it('GLOW-GymPlan-19 a done tile reads "Monday, Push, done" to a screen reader', async () => {
    ppl();
    addSessions(doneSession('2026-12-07', 0, 'Push'));
    await renderScreen(<GymPlan />);
    expect(screen.getByLabelText('Monday, Push, done')).toBeTruthy();
    expect(screen.getByLabelText('Tuesday, Pull')).toBeTruthy();
  });

  it('GLOW-GymPlan-20 Coming up lists Wednesday and Thursday with counts and each opens that day', async () => {
    useTestClock('2026-12-07T10:00:00', 'UTC'); // Monday
    plan(['Push', 'Rest', 'Legs', 'Pull', 'Rest', 'Rest', 'Rest']);
    await renderScreen(<GymPlan />);
    expect(screen.getByText('Coming up')).toBeTruthy();
    expect(screen.getByText('Wednesday, legs')).toBeTruthy();
    expect(screen.getByText('Thursday, pull')).toBeTruthy();
    expect(screen.queryByText('Tuesday, rest')).toBeNull();
    expect(screen.getAllByText('6').length).toBeGreaterThanOrEqual(2);
    await fireEvent.press(screen.getByText('Thursday, pull'));
    expect(push).toHaveBeenCalledWith({ pathname: '/GymDay', params: { day: '3' } });
    await fireEvent.press(screen.getByText('Wednesday, legs'));
    expect(push).toHaveBeenCalledWith({ pathname: '/GymDay', params: { day: '2' } });
  });
});

describe('GymDay', () => {
  const tick = (n: number) => {
    const ids = ['bench-press', 'shoulder-press', 'incline-press', 'cable-fly', 'lateral-raise', 'tricep-pushdown'];
    let k = 0;
    for (const id of ids) for (let i = 0; i < 3 && k < n; i++, k++) useGym.getState().tickSet(3, id, i, { reps: 8, weightKg: 50 }, 90, 'next');
  };

  it('GLOW-GymDay-06 the set sheet saves 10 reps at 47.5 kg on the set', async () => {
    ppl();
    params.mockReturnValue({ day: '3' });
    await renderScreen(<GymDay />);
    await fireEvent(screen.getByLabelText(/^Bench press, set 1 of 3/), 'longPress');
    await fireEvent.changeText(await screen.findByLabelText('Reps'), '10');
    await fireEvent.changeText(screen.getByLabelText('Weight in kg'), '47.5');
    await fireEvent.press(screen.getByText('Save'));
    const set = useGym.getState().sessions[0].sets.find((x) => x.exerciseId === 'bench-press' && x.index === 0);
    expect(set).toMatchObject({ reps: 10, weightKg: 47.5 });
  });

  it('GLOW-GymDay-09 a running rest timer continues from restEndsAt after the screen is left and reopened', async () => {
    ppl();
    params.mockReturnValue({ day: '3' });
    useGym.getState().tickSet(3, 'bench-press', 0, { reps: 8, weightKg: 50 }, 60, 'next');
    const first = await renderScreen(<GymDay />);
    expect(screen.getByText('1:00')).toBeTruthy();
    await first.unmount();
    advance(25_000);
    await renderScreen(<GymDay />);
    expect(screen.getByText('0:35')).toBeTruthy();
  });

  it('GLOW-GymDay-10 the timer is a live region only at 10 and 0 seconds', async () => {
    ppl();
    params.mockReturnValue({ day: '3' });
    useGym.getState().tickSet(3, 'bench-press', 0, { reps: 8, weightKg: 50 }, 12, 'next');
    await renderScreen(<GymDay />);
    expect(screen.getByText('0:12').props.accessibilityLiveRegion).toBe('none');
    await act(async () => { advance(1000); });
    expect(screen.getByText('0:11').props.accessibilityLiveRegion).toBe('none');
    await act(async () => { advance(1000); });
    expect(screen.getByText('0:10').props.accessibilityLiveRegion).toBe('polite');
    await act(async () => { advance(1000); });
    expect(screen.getByText('0:09').props.accessibilityLiveRegion).toBe('none');
  });

  it('GLOW-GymDay-11 Finish with nothing ticked asks, with Discard and Keep going', async () => {
    ppl();
    params.mockReturnValue({ day: '3' });
    await renderScreen(<GymDay />);
    await fireEvent.press(screen.getByText('Finish'));
    expect(await screen.findByText('You have not ticked a single set.')).toBeTruthy();
    expect(screen.getByText('Discard')).toBeTruthy();
    await fireEvent.press(screen.getByText('Keep going'));
    expect(router.back).not.toHaveBeenCalled();
    expect(useGym.getState().sessions.filter((s) => s.status === 'done')).toHaveLength(0);
  });

  it('GLOW-GymDay-12 Finish with 5 of 18 ticked saves at once and the toast has Undo', async () => {
    ppl();
    params.mockReturnValue({ day: '3' });
    tick(5);
    advance(31 * 60_000);
    await renderScreen(<><GymDay /><ToastHost /></>);
    expect(screen.getByText('5 of 18 sets done')).toBeTruthy();
    await fireEvent.press(screen.getByText('Finish'));
    expect(useGym.getState().sessions[0].status).toBe('done');
    expect(await screen.findByText('Workout saved. 31 min')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(useGym.getState().sessions[0].status).toBe('active');
  });

  it('GLOW-GymDay-14 a rest day has no Finish button and says so', async () => {
    ppl();
    params.mockReturnValue({ day: '6' });
    await renderScreen(<GymDay />);
    expect(screen.queryByText('Finish')).toBeNull();
    expect(screen.getByText('Nothing to tick. Rest days never break your streak, so lie down.')).toBeTruthy();
  });

  it('GLOW-GymDay-15 a training day with no exercises offers Add exercises', async () => {
    useGym.getState().savePlan({ split: 'Custom', days: [{ type: 'Push', exercises: [] }, ...planFrom(TEMPLATE.PPL).slice(1)], defaultRestSec: 90, units: 'kg', alarmId: null });
    params.mockReturnValue({ day: '0' });
    await renderScreen(<GymDay />);
    expect(screen.getByText('Empty day. Add something to lift.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add exercises'));
    expect(push).toHaveBeenCalledWith({ pathname: '/ExercisePick', params: { day: '0' } });
  });

  it('GLOW-GymDay-17 an active session holds the screen awake and lets go on unmount', async () => {
    ppl();
    params.mockReturnValue({ day: '3' });
    const none = await renderScreen(<GymDay />);
    expect(activateKeepAwakeAsync).not.toHaveBeenCalled();
    await none.unmount();
    useGym.getState().tickSet(3, 'bench-press', 0, { reps: 8, weightKg: 50 }, 90, 'next');
    const view = await renderScreen(<GymDay />);
    expect(activateKeepAwakeAsync).toHaveBeenCalledTimes(1);
    expect(deactivateKeepAwake).not.toHaveBeenCalled();
    await view.unmount();
    expect(deactivateKeepAwake).toHaveBeenCalledTimes(1);
  });

  it('GLOW-GymDay-18 a set reads as "Lat pulldown, set 2 of 3, 45 kg, 12 reps, not done"', async () => {
    useGym.getState().savePlan({ split: 'Custom', days: [{ type: 'Pull', exercises: ['lat-pulldown'] }, ...planFrom(TEMPLATE.PPL).slice(1)], defaultRestSec: 90, units: 'kg', alarmId: null });
    useGym.getState().setCfg('lat-pulldown', { sets: 3, reps: 12, weightKg: 45 });
    params.mockReturnValue({ day: '0' });
    await renderScreen(<GymDay />);
    expect(screen.getByLabelText('Lat pulldown, set 2 of 3, 45 kg, 12 reps, not done')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Lat pulldown, set 2 of 3, 45 kg, 12 reps, not done'));
    expect(screen.getByLabelText('Lat pulldown, set 2 of 3, 45 kg, 12 reps, done')).toBeTruthy();
  });

  it('GLOW-GymDay-20 two finished sessions on Monday count one day', () => {
    const days = planFrom(TEMPLATE.PPL);
    const a = doneSession('2026-12-07', 0, 'Push');
    const b = { ...doneSession('2026-12-07', 0, 'Push'), id: 'second' };
    expect(weekStats([a, b], days, '2026-12-10')).toEqual({ done: 1, planned: 6 });
  });

  it('GLOW-GymDay-22 tapping the exercise name opens Exercise with name id and day', async () => {
    ppl();
    params.mockReturnValue({ day: '3' });
    await renderScreen(<GymDay />);
    await fireEvent.press(screen.getByText('Shoulder press'));
    expect(push).toHaveBeenCalledWith({ pathname: '/Exercise', params: { id: 'shoulder-press', day: '3' } });
  });
});

describe('Exercise', () => {
  const open = (p: Record<string, string>) => { params.mockReturnValue(p); return renderScreen(<><Exercise /><ToastHost /></>); };

  it('GLOW-Exercise-01 an unknown id says it is not in the library', async () => {
    await open({ id: 'nope' });
    expect(screen.getByText('That exercise is not in the library.')).toBeTruthy();
  });

  it('GLOW-Exercise-02 an exercise without media shows no "Looping demo" tag', async () => {
    await open({ id: 'squat' });
    expect(screen.getByText('Squat')).toBeTruthy();
    expect(screen.queryByText('Looping demo')).toBeNull();
    expect(screen.queryByText(/demo/i)).toBeNull();
  });

  it('GLOW-Exercise-04 with a video id the button opens the watch URL', async () => {
    const ex = byId('squat')!;
    ex.videoId = 'abc123';
    const spy = jest.spyOn(Linking, 'openURL').mockImplementation(async () => undefined);
    try {
      await open({ id: 'squat' });
      await fireEvent.press(screen.getByText('Watch full video on YouTube'));
      expect(spy).toHaveBeenCalledWith('https://www.youtube.com/watch?v=abc123');
    } finally { ex.videoId = null; }
  });

  it('GLOW-Exercise-05 with no video id the button reads "Search YouTube"', async () => {
    await open({ id: 'squat' });
    expect(screen.getByText('Search YouTube')).toBeTruthy();
    expect(screen.queryByText('Watch full video on YouTube')).toBeNull();
  });

  it('GLOW-Exercise-06 when openURL rejects a toast says "Could not open YouTube."', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    await open({ id: 'squat' });
    await fireEvent.press(screen.getByText('Search YouTube'));
    expect(await screen.findByText('Could not open YouTube.')).toBeTruthy();
  });

  it('GLOW-Exercise-11 the last session shows "Last time 42.5 kg for 12"', async () => {
    addSessions(doneSession('2026-12-07', 0, 'Push', { sets: [{ exerciseId: 'bench-press', index: 0, reps: 12, weightKg: 42.5, doneAt: atMin('2026-12-07', 425) }] }));
    await open({ id: 'bench-press' });
    expect(screen.getByText('Last time 42.5 kg for 12')).toBeTruthy();
  });

  it('GLOW-Exercise-12 with no history it says "First time"', async () => {
    await open({ id: 'bench-press' });
    expect(screen.getByText('First time')).toBeTruthy();
  });

  it('GLOW-Exercise-13 an exercise with no written tips has no Form tips and no safety line', async () => {
    expect(byId('goblet-squat')!.tips).toEqual([]);
    await open({ id: 'goblet-squat' });
    expect(screen.queryByText('Form tips')).toBeNull();
    expect(screen.queryByText('Stop if something hurts.')).toBeNull();
  });

  it('GLOW-Exercise-14 opened with no day there is no Swap button', async () => {
    ppl();
    await open({ id: 'squat' });
    expect(screen.queryByText('Swap')).toBeNull();
  });

  it('GLOW-Exercise-15 opened with a day that holds the exercise there is a Swap button', async () => {
    ppl();
    await open({ id: 'squat', day: '2' });
    await fireEvent.press(screen.getByText('Swap'));
    expect(push).toHaveBeenCalledWith({ pathname: '/ExercisePick', params: { day: '2', swap: 'squat' } });
  });

  it('GLOW-Exercise-16 at font scale 2 nothing is clipped and the fields stay 44 tall', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    await open({ id: 'squat' });
    for (const t of screen.queryAllByText(/./)) {
      expect(t.props.numberOfLines).toBeUndefined();
      expect(t.props.ellipsizeMode).toBeUndefined();
    }
    for (const label of ['Sets and reps', 'Weight', 'Rest']) {
      let el = screen.getByLabelText(label) as { parent: unknown; props: { style?: unknown } } | null;
      let tall = 0;
      while (el && !tall) { tall = flat(el).minHeight ?? 0; if (tall < 44) { tall = 0; el = el.parent as typeof el; } }
      expect(tall).toBeGreaterThanOrEqual(44);
    }
    expect(screen.getByText('Search YouTube')).toBeTruthy();
  });
});

describe('ExercisePick', () => {
  const pick = (p: Record<string, string> = {}) => { params.mockReturnValue(p); return renderScreen(<><ExercisePick /><ToastHost /></>); };
  const search = async (q: string) => {
    await fireEvent.changeText(screen.getByLabelText(/^Search \d+ exercises$/), q);
    await act(async () => { advance(200); });
  };

  it('GLOW-ExercisePick-02 browse mode on an all rest plan opens Exercise and leaves the plan alone', async () => {
    plan(['Rest', 'Rest', 'Rest', 'Rest', 'Rest', 'Rest', 'Rest']);
    const before = JSON.stringify(useGym.getState().days);
    await pick();
    await fireEvent.press(screen.getByLabelText('Open Lat pulldown'));
    expect(push).toHaveBeenCalledWith({ pathname: '/Exercise', params: { id: 'lat-pulldown' } });
    expect(JSON.stringify(useGym.getState().days)).toBe(before);
  });

  it('GLOW-ExercisePick-04 a padded, mixed case query finds Pull-up', async () => {
    await pick();
    await search('  Pull UP ');
    expect(screen.getByText('Pull-up')).toBeTruthy();
    expect(screen.queryByText('Lat pulldown')).toBeNull();
  });

  it('GLOW-ExercisePick-05 a query matches equipment and a muscle group', async () => {
    await pick();
    await search('dumbbell');
    expect(screen.getByText('Single arm row')).toBeTruthy();
    await search('legs');
    expect(screen.getByText('Squat')).toBeTruthy();
    expect(screen.queryByText('Single arm row')).toBeNull();
  });

  it('GLOW-ExercisePick-06 a query with no match says No exercise called “zzz”.', async () => {
    await pick();
    await search('zzz');
    expect(screen.getByText('No exercise called “zzz”.')).toBeTruthy();
  });

  it('GLOW-ExercisePick-07 swapping to an exercise already in the day is disabled "In plan" and changes nothing', async () => {
    ppl();
    const before = JSON.stringify(useGym.getState().days);
    await pick({ day: '2', swap: 'squat' });
    await search('lunges');
    const row = screen.getByLabelText('In plan, Lunges');
    expect(row.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(row);
    expect(JSON.stringify(useGym.getState().days)).toBe(before);
    expect(router.back).not.toHaveBeenCalled();
  });

  it('GLOW-ExercisePick-08 swapping Squat to Leg press replaces it at the same index', async () => {
    useGym.getState().savePlan({ split: 'Custom', days: [{ type: 'Push', exercises: [] }, { type: 'Pull', exercises: [] }, { type: 'Legs', exercises: ['squat', 'lunges', 'calf-raise'] }, ...planFrom(TEMPLATE.PPL).slice(3)], defaultRestSec: 90, units: 'kg', alarmId: null });
    await pick({ day: '2', swap: 'squat' });
    await search('leg press');
    await fireEvent.press(screen.getByLabelText('Swap in, Leg press'));
    expect(useGym.getState().days[2].exercises).toEqual(['leg-press', 'lunges', 'calf-raise']);
    expect(router.back).toHaveBeenCalled();
  });

  it('GLOW-ExercisePick-09 adding to a rest day asks to make it a training day, and Leave it keeps Rest', async () => {
    ppl();
    await pick({ day: '6' });
    expect(await screen.findByText('This is a rest day. Make it a training day?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Leave it'));
    expect(useGym.getState().days[6]).toEqual({ type: 'Rest', exercises: [] });
    expect(router.back).toHaveBeenCalled();
  });

  it('GLOW-ExercisePick-10 Done goes back to the screen it came from', async () => {
    ppl();
    await pick({ day: '0' });
    await fireEvent.press(screen.getByText('Done'));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('GLOW-ExercisePick-11 Add shows a toast with Undo and Undo removes the exercise', async () => {
    ppl();
    await pick({ day: '1' });
    await fireEvent.press(screen.getByLabelText('Add Pull-up to Pull day'));
    expect(useGym.getState().days[1].exercises).toContain('pull-up');
    expect(await screen.findByText('Added Pull-up to Pull day')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(useGym.getState().days[1].exercises).not.toContain('pull-up');
  });

  it('GLOW-ExercisePick-12 the library note does not mention demos', async () => {
    await pick();
    expect(screen.getByText('Tap the play tile to open an exercise.')).toBeTruthy();
    expect(screen.queryByText(/demo/i)).toBeNull();
    expect(screen.queryByText(/looping/i)).toBeNull();
  });

  it('GLOW-ExercisePick-13 the Add button for Squat reads "Add Squat to Legs day"', async () => {
    plan(['Push', 'Pull', 'Legs', 'Rest', 'Rest', 'Rest', 'Rest']);
    useGym.getState().toggleEx(2, 'squat');
    await pick({ day: '2' });
    await fireEvent.press(screen.getByText('Legs'));
    expect(screen.getByLabelText('Add Squat to Legs day')).toBeTruthy();
  });
});

describe('GymPlanEdit', () => {
  const edit = () => renderScreen(<><GymPlanEdit /><ToastHost /></>);
  const customise = () => { for (const d of [0, 1, 2]) useGymDraft.getState().toggleEx(d, 'plank'); };

  it('GLOW-GymPlanEdit-02 the Android back button on a changed draft asks the same Discard prompt', async () => {
    ppl();
    const handlers: (() => boolean)[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_n: string, fn: () => boolean) => {
      handlers.push(fn);
      return { remove: () => { handlers.splice(handlers.indexOf(fn), 1); } };
    }) as never);
    await edit();
    expect(handlers).toHaveLength(0);
    await act(async () => { customise(); });
    expect(handlers.length).toBeGreaterThan(0);
    await act(async () => { expect(handlers.at(-1)!()).toBe(true); });
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('GLOW-GymPlanEdit-05 choosing Upper lower over custom picks on 3 days asks "Replace your plan?"', async () => {
    ppl();
    await edit();
    await act(async () => { customise(); });
    await fireEvent.press(screen.getByText('Upper lower'));
    expect(await screen.findByText('Replace your plan?')).toBeTruthy();
    expect(useGymDraft.getState().draft!.days.map((d) => d.type)).toEqual(TEMPLATE.PPL);
  });

  it('GLOW-GymPlanEdit-06 Undo in the toast after Replace restores the previous days', async () => {
    ppl();
    await edit();
    await act(async () => { customise(); });
    const before = JSON.stringify(useGymDraft.getState().draft!.days);
    await fireEvent.press(screen.getByText('Upper lower'));
    await fireEvent.press(await screen.findByText('Replace'));
    expect(useGymDraft.getState().draft!.days.map((d) => d.type)).toEqual(TEMPLATE['Upper lower']);
    await fireEvent.press(await screen.findByLabelText('Undo'));
    expect(JSON.stringify(useGymDraft.getState().draft!.days)).toBe(before);
    expect(useGymDraft.getState().draft!.split).toBe('PPL');
  });

  it('GLOW-GymPlanEdit-07 the day type chevron opens a sheet that lists the 7 types', async () => {
    ppl();
    await edit();
    await fireEvent.press(screen.getByLabelText('Day type, Monday'));
    expect(await screen.findByText('Day type')).toBeTruthy();
    for (const t of ['Push', 'Pull', 'Legs', 'Upper', 'Lower', 'Full body', 'Rest']) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
  });

  it('GLOW-GymPlanEdit-08 changing the type of a customised day confirms, then loads the new defaults', async () => {
    ppl();
    await edit();
    await act(async () => { customise(); });
    await fireEvent.press(screen.getByLabelText('Day type, Monday'));
    await screen.findByText('Day type');
    await fireEvent.press(screen.getAllByText('Legs').at(-1)!);
    expect(await screen.findByText('Change day type?')).toBeTruthy();
    expect(useGymDraft.getState().draft!.days[0].type).toBe('Push');
    await fireEvent.press(screen.getByText('Change'));
    const d = useGymDraft.getState().draft!;
    expect(d.days[0].type).toBe('Legs');
    expect(d.days[0].exercises).toEqual(planFrom(['Legs'])[0].exercises);
    expect(d.split).toBe('Custom');
  });

  it('GLOW-GymPlanEdit-09 a day row offers the custom action "Change day type"', async () => {
    ppl();
    await edit();
    const row = screen.getByLabelText(/^Monday, Push, 6 exercises/);
    expect(row.props.accessibilityActions).toEqual(expect.arrayContaining([expect.objectContaining({ label: 'Change day type' })]));
    await act(async () => { row.props.onAccessibilityAction({ nativeEvent: { actionName: 'changeType' } }); });
    expect(await screen.findByText('Day type')).toBeTruthy();
  });

  it('GLOW-GymPlanEdit-11 switching to lb changes the plan units and leaves stored kg alone', async () => {
    ppl();
    useGym.getState().setCfg('bench-press', { weightKg: 50 });
    await edit();
    await fireEvent.press(screen.getByText('lb'));
    await fireEvent.press(screen.getByText('Save'));
    expect(useGym.getState().units).toBe('lb');
    expect(useGym.getState().cfg['bench-press'].weightKg).toBe(50);
  });

  it('GLOW-GymPlanEdit-14 an all rest plan says it is a rest week and Save stays enabled', async () => {
    await edit();
    expect(screen.getByText('No training days. That is a rest week.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(useGym.getState().days).toHaveLength(7);
    expect(useGym.getState().days.every((d) => d.type === 'Rest')).toBe(true);
    expect(router.back).toHaveBeenCalled();
  });
});
