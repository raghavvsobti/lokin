import '@/features';
import { addHabit } from '@/features/habits/actions';
import { addTodo } from '@/features/tasks/actions';
import { useTasks } from '@/features/tasks/store';
import { useHabits } from '@/features/habits/store';
import { checkSession, sessionLost, signIn, signOut, signUp, syncNow, useCloud } from '@/lib/cloud';
import { __resetCloudForTests } from '@/lib/cloud/state';
import { registry } from '@/lib/registry';
import { setSettings, useSettings } from '@/lib/settings';
import { useTestClock } from '../clock';
import { fakeServer } from './fakeServer';

let server: ReturnType<typeof fakeServer>;
const names = () => useHabits.getState().habits.filter((h) => h.deletedAt === null).map((h) => h.name).sort();

/** Another phone: same account, nothing on it yet. */
async function otherPhone() {
  registry.resetAll();
  __resetCloudForTests();
  setSettings({ mode: 'none' });
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://api.test';
  useTestClock('2026-12-13T10:00:00', 'Asia/Dubai');
  server = fakeServer();
  global.fetch = server.fetchFn as never;
  registry.resetAll();
  __resetCloudForTests();
});
afterEach(() => { delete process.env.EXPO_PUBLIC_API_URL; });

describe('account sync', () => {
  it('SYNC-01 a new account uploads this phone\'s data, and a second phone signing in gets it', async () => {
    addHabit({ name: 'Gym', time: 420 });
    await signUp('me@x.com', 'password1', 'Me');
    expect(useSettings.getState().mode).toBe('cloud');
    expect(server.docs.has('u1:habits')).toBe(true);
    await otherPhone();
    expect(names()).toEqual([]);
    await signIn('me@x.com', 'password1');
    expect(names()).toEqual(['Gym']);
  });

  it('SYNC-02 two devices adding different things end up with both, not one overwriting the other', async () => {
    await signUp('me@x.com', 'password1', 'Me');
    addHabit({ name: 'Gym', time: 420 });
    await syncNow();
    // The web app adds Read while this phone, offline, adds Walk.
    const phone = JSON.parse(JSON.stringify(registry.get('habits')!.snapshot()));
    const phoneMeta = { ...useCloud.getState().meta };
    await otherPhone();
    await signIn('me@x.com', 'password1');
    addHabit({ name: 'Read', time: 1290 });
    await syncNow();
    registry.get('habits')!.restore(phone);
    useCloud.setState({ meta: phoneMeta });
    addHabit({ name: 'Walk', time: 1080 });
    await syncNow();
    expect(names()).toEqual(['Gym', 'Read', 'Walk']);
    await otherPhone();
    await signIn('me@x.com', 'password1');
    expect(names()).toEqual(['Gym', 'Read', 'Walk']);
  });

  it('SYNC-05 a new device joining keeps the account\'s settings (onboarded, theme), not its own defaults', async () => {
    await signUp('me@x.com', 'password1', 'Me');
    setSettings({ onboarded: true, theme: 'matcha' });
    await syncNow();
    await otherPhone();
    await signIn('me@x.com', 'password1');
    expect(useSettings.getState()).toMatchObject({ onboarded: true, theme: 'matcha', mode: 'cloud' });
  });

  it('SYNC-03 sample data never syncs, and nothing syncs while signed out', async () => {
    await signUp('me@x.com', 'password1', 'Me');
    await signOut();
    expect(useSettings.getState().mode).toBe('local');
    expect(await syncNow()).toBe(false);
    await signIn('me@x.com', 'password1');
    setSettings({ demo: true });
    expect(await syncNow()).toBe(false);
  });

  /** Every call takes a few turns, and the most open at once is counted. */
  const slowly = (hold: (url: string) => Promise<void> | void = () => undefined) => {
    let now = 0; let most = 0;
    global.fetch = (async (url: string, init?: never) => {
      now++; most = Math.max(most, now);
      for (let i = 0; i < 300; i++) await Promise.resolve();
      try { await hold(url); return await server.fetchFn(url, init); } finally { now--; }
    }) as never;
    return () => most;
  };

  it('SYNC-10 a new device is not marked signed in until the account\'s settings are here, so onboarding never flashes', async () => {
    await signUp('me@x.com', 'password1', 'Me');
    setSettings({ onboarded: true });
    await syncNow();
    await otherPhone();
    const seen: string[] = [];
    const off = useSettings.subscribe((s) => { seen.push(`${s.mode} ${s.onboarded}`); });
    await signIn('me@x.com', 'password1');
    off();
    expect(seen).toContain('cloud true');
    expect(seen).not.toContain('cloud false');
  });

  it('SYNC-06 sign in moves several stores at once, never more than six, and settings come first', async () => {
    addHabit({ name: 'Gym', time: 420 });
    addTodo({ title: 'Buy milk' });
    setSettings({ theme: 'matcha' });
    await signUp('me@x.com', 'password1', 'Me');
    await otherPhone();
    server.fetchFn.mockClear();
    const most = slowly();
    await signIn('me@x.com', 'password1');
    expect(names()).toEqual(['Gym']);
    expect(most()).toBeGreaterThan(1);
    expect(most()).toBeLessThanOrEqual(6);
    const stores = server.fetchFn.mock.calls.map(([u]) => u).filter((u) => /\/sync\/[a-z]+$/.test(u));
    expect(stores[0]).toContain('/sync/settings');
  });

  it('SYNC-07 a store the server refuses is named, and every other store still syncs', async () => {
    addHabit({ name: 'Gym', time: 420 });
    addTodo({ title: 'Buy milk' });
    await signUp('me@x.com', 'password1', 'Me');
    await otherPhone();
    global.fetch = (async (url: string, init?: never) =>
      url.endsWith('/sync/habits') ? { ok: false, status: 413, json: async () => ({ error: 'too_large', message: 'Too large.' }) } : server.fetchFn(url, init)) as never;
    await signIn('me@x.com', 'password1');
    expect(useCloud.getState()).toMatchObject({ status: 'error', error: 'Did not sync: habits. Too large.' });
    expect(useTasks.getState().todos.map((t) => t.title)).toContain('Buy milk');
    global.fetch = server.fetchFn as never;
    expect(await syncNow()).toBe(true);
    expect(names()).toEqual(['Gym']);
  });

  it('SYNC-08 something ticked while the server answers is kept', async () => {
    addHabit({ name: 'Gym', time: 420 });
    await signUp('me@x.com', 'password1', 'Me');
    await otherPhone();
    let added = false;
    global.fetch = (async (url: string, init?: never) => {
      const r = await server.fetchFn(url, init);
      if (!added && url.endsWith('/sync/habits')) { added = true; addHabit({ name: 'Walk', time: 1080 }); }
      return r;
    }) as never;
    await signIn('me@x.com', 'password1');
    expect(names()).toEqual(['Gym', 'Walk']);
  });

  it('SYNC-09 a session the server ended is noticed, keeps the data, and signing in again syncs', async () => {
    await signUp('me@x.com', 'password1', 'Me');
    expect(sessionLost()).toBe(false);
    server.sessions.clear();
    addHabit({ name: 'Gym', time: 420 });
    await checkSession();
    expect(sessionLost()).toBe(true);
    expect(names()).toEqual(['Gym']);
    await signIn('me@x.com', 'password1');
    expect(sessionLost()).toBe(false);
    expect(JSON.stringify(server.docs.get('u1:habits')!.data)).toContain('Gym');
    await signOut();
    expect(sessionLost()).toBe(false);
  });

  it('SYNC-04 a wrong password says so and signs nothing in', async () => {
    await signUp('me@x.com', 'password1', 'Me');
    await signOut();
    await expect(signIn('me@x.com', 'nope-nope')).rejects.toMatchObject({ code: 'bad_credentials' });
    expect(useCloud.getState().user).toBeNull();
  });
});
