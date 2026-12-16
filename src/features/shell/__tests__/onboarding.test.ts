import '@/features/alarms/planners';
import { planAlarms } from '@/features/alarms/planners';
import { useAlarms } from '@/features/alarms/store';
import { planPreview } from '@/lib/notify';
import { useHabits } from '@/features/habits/store';
import { useWater } from '@/features/water/store';
import { registry } from '@/lib/registry';
import { empty, setSettings, useSettings } from '@/lib/settings';
import { finishOnboarding } from '../onboarding';
import { freshOnboarding, startOnThisPhone, startWithSample } from '../start';
import { cleanName, nameError } from '../name';
import { createHabits, missingKeys, removeHabits, STARTERS, STARTER_HABITS, starterSub } from '../starters';
import { useTestClock } from '../../../../test/clock';

const notif = jest.requireMock('expo-notifications') as { getPermissionsAsync: jest.Mock };

function answer(a: Partial<ReturnType<typeof freshOnboarding>['answers']>) {
  const o = freshOnboarding();
  setSettings({ mode: 'local', onboarding: { ...o, answers: { ...o.answers, ...a } } });
}

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState(empty());
});

describe('login', () => {
  it('START-Login-01 starts with an empty name', () => {
    expect(useSettings.getState().name).toBe('');
  });

  it('START-Login-04 trims the name and begins onboarding at the what-for step', () => {
    expect(startOnThisPhone('  Sam  ')).toBeNull();
    const s = useSettings.getState();
    expect(s).toMatchObject({ name: 'Sam', mode: 'local' });
    expect(s.onboarding?.step).toBe('use');
    expect(s.createdAt).not.toBeNull();
  });

  it('START-Login-03 asks for a name', () => {
    expect(startOnThisPhone('   ')).toBe('Add a name to start.');
    expect(useSettings.getState().mode).toBe('none');
  });

  it('START-Login-05 accepts 41 characters and more, keeps emoji as one', () => {
    expect(nameError('x'.repeat(41))).toBeNull();
    expect(nameError('x'.repeat(2000))).toBeNull();
    expect(nameError('x'.repeat(40))).toBeNull();
    expect(nameError('🙂'.repeat(40))).toBeNull();
    expect(cleanName('Sam\nLee')).toBe('Sam Lee');
  });

  it('START-Login-17 makes the account once however often Start is tapped', () => {
    startOnThisPhone('Sam');
    const at = useSettings.getState().createdAt;
    startOnThisPhone('Other');
    expect(useSettings.getState()).toMatchObject({ name: 'Sam', createdAt: at });
  });

  it('START-Login-07 sample data turns demo on and skips onboarding', () => {
    expect(startWithSample()).toBeNull();
    expect(useSettings.getState()).toMatchObject({ demo: true, onboarded: true, mode: 'local', name: 'Sample' });
    expect(useHabits.getState().habits.length).toBeGreaterThan(0);
  });

  it('START-Login-07 sample data works on a fresh phone after the launch housekeeping ran', () => {
    // At launch Habits closes finished days (settledThrough). That bookkeeping is not user data.
    useHabits.getState().settle();
    expect(startWithSample()).toBeNull();
    expect(useSettings.getState().demo).toBe(true);
  });

  it('START-Demo-04 sample data is refused when the phone holds data', () => {
    useHabits.getState().add({ name: 'Mine', short: 'Mine', time: 480, days: Array(7).fill(true), pauseIn: [], counts: true, icon: 'Sun' });
    expect(startWithSample()).toBe('Clear your data first.');
    expect(useSettings.getState().demo).toBe(false);
  });
});

describe('finishOnboarding', () => {
  it('START-Onb-07 makes the picked habits, the water goal and marks onboarded', async () => {
    answer({ wakeMin: 435, habitKeys: ['wake', 'gym'], waterGoalMl: 3000 });
    await finishOnboarding();
    const habits = useHabits.getState().habits;
    expect(habits.map((h) => h.name)).toEqual(['Wake up', 'Gym']);
    expect(habits.find((h) => h.name === 'Wake up')?.time).toBe(435);
    expect(useWater.getState().goal).toBe(3000);
    expect(useSettings.getState()).toMatchObject({ onboarded: true, wakeMin: 435 });
    expect(useSettings.getState().onboarding?.step).toBeNull();
  });

  it('START-Onb-08 is safe to run twice', async () => {
    answer({ wakeMin: 435, habitKeys: ['wake', 'gym'], waterGoalMl: 3000 });
    await finishOnboarding();
    await finishOnboarding();
    expect(useHabits.getState().habits).toHaveLength(2);
  });

  it('START-Onb-09 schedules the wake alarm and streak saver when pings are allowed', async () => {
    // Pinned to the morning: after 9 pm the saver for today has passed and leaves the plan.
    useTestClock('2026-12-10T09:00');
    answer({ wakeMin: 435, habitKeys: ['wake'] });
    await finishOnboarding();
    const alarms = useAlarms.getState().alarms;
    expect(alarms.find((a) => a.label === 'Wake up')?.timeMin).toBe(435);
    expect(alarms.find((a) => a.label === 'Streak saver')?.timeMin).toBe(1260);
    // They reach the notify engine: the plan holds both.
    const keys = planPreview().map((p) => p.key);
    expect(keys).toContain(`alarm:${alarms.find((a) => a.label === 'Wake up')!.id}:ring`);
    expect(keys).toContain(`alarm:${alarms.find((a) => a.label === 'Streak saver')!.id}:saver`);
  });

  it('START-Onb-09 a 5:30 am wake alarm rings inside quiet hours (10 pm to 6 am by default)', async () => {
    answer({ wakeMin: 330, habitKeys: ['wake'] });
    await finishOnboarding();
    const wake = useAlarms.getState().alarms.find((a) => a.label === 'Wake up')!;
    expect(wake).toMatchObject({ timeMin: 330, ping: 'alarm', quietHours: true });
    const req = planAlarms(registry.snapshotAll() as never, Date.now()).find((r) => r.key === `alarm:${wake.id}:ring`);
    expect(req).toMatchObject({ kind: 'alarm', quiet: 'bypass' });
  });

  it('START-Onb-09 a wake time without the Wake up habit still sets the wake alarm', async () => {
    answer({ wakeMin: 420, habitKeys: [] });
    await finishOnboarding();
    expect(useAlarms.getState().alarms.find((a) => a.label === 'Wake up')?.timeMin).toBe(420);
  });

  it('START-Onb-10 makes habits and no alarms when notifications are denied', async () => {
    notif.getPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: true });
    answer({ wakeMin: 435, habitKeys: ['wake'] });
    await expect(finishOnboarding()).resolves.toMatchObject({ alarms: 0 });
    expect(useHabits.getState().habits).toHaveLength(1);
    expect(useAlarms.getState().alarms).toHaveLength(0);
  });

  it('START-Onb-07 makes the fasts picked during onboarding, once', async () => {
    const { useCalendar } = require('@/features/calendar/store') as typeof import('@/features/calendar/store');
    answer({ fasts: ['Ekadashi'] });
    await finishOnboarding();
    await finishOnboarding();
    expect(useCalendar.getState().fasts.filter((f) => f.deletedAt === null).map((f) => f.name)).toEqual(['Ekadashi']);
  });

  it('START-Onb-07 makes no fast when none was picked', async () => {
    const { useCalendar } = require('@/features/calendar/store') as typeof import('@/features/calendar/store');
    answer({});
    await finishOnboarding();
    expect(useCalendar.getState().fasts.filter((f) => f.deletedAt === null)).toHaveLength(0);
  });

  it('START-Onb-11 makes no habits when none were picked', async () => {
    answer({});
    await finishOnboarding();
    expect(useHabits.getState().habits).toHaveLength(0);
    expect(useSettings.getState().onboarded).toBe(true);
  });

  it('START-Onb-04 keeps a custom habit', async () => {
    answer({ customHabits: ['Stretch'] });
    await finishOnboarding();
    expect(useHabits.getState().habits.map((h) => h.name)).toEqual(['Stretch']);
  });
});

describe('starters', () => {
  it('START-First-09 builds each row sub from the habits it creates', () => {
    for (const s of STARTERS) expect(starterSub(s)).toBe(s.habits.map((k) => STARTER_HABITS[k].name).join(', '));
  });

  it('START-First-04 skips a habit that exists, in any case', () => {
    createHabits([{ name: 'read', key: null }], null);
    const evening = STARTERS.find((s) => s.id === 'evening')!;
    expect(missingKeys(evening.habits).map((m) => m.name)).not.toContain('Read');
  });

  it('START-First-06 puts Wake up at the wake time', () => {
    createHabits(missingKeys(['wake']), 435);
    expect(useHabits.getState().habits[0].time).toBe(435);
  });

  it('START-First-05 takes the habits back', () => {
    const ids = createHabits(missingKeys(['wake', 'gym', 'read']), null);
    expect(useHabits.getState().habits).toHaveLength(3);
    removeHabits(ids);
    expect(useHabits.getState().habits).toHaveLength(0);
  });
});
