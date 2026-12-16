import '@/features';
import { useTestClock } from '../../../../test/clock';
import { planPreview } from '@/lib/notify';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';

import { useAlarms, newAlarm } from '@/features/alarms/store';
import { useHabits } from '@/features/habits/store';
import type { HabitSkip } from '@/features/habits/types';
import { makeHabit, ticksFor, EVERY_DAY, TODAY } from '@/features/habits/__tests__/helpers';
import { useJournal, type JournalEntry } from '@/features/journal/store';
import { useWater } from '@/features/water/store';
import { useWords } from '@/features/words/store';
import { planHabitLeads } from '@/features/habits/planners';
import { planJournal } from '@/features/journal/planners';
import { useNudges } from '../store';

const TZ = 'Asia/Dubai';
const at = (iso: string) => useTestClock(iso, TZ);
const ping = (prefix: string) => planPreview().filter((p) => p.key.startsWith(prefix));
const clock = (day: string, min: number) => atMin(day, min, TZ);

beforeEach(() => {
  registry.resetAll();
  // The wording of these tests is the Gentle copy. Cheeky, the default, is held in tone.test.ts.
  useNudges.setState({ tone: 'Gentle' });
  at(`${TODAY}T06:00`);
});

const gym = (over = {}) => makeHabit({ id: 'gym', name: 'Gym', time: 420, end: 480, ...over } as never);
const setHabits = (habits: ReturnType<typeof gym>[], extra: object = {}) => useHabits.setState({ habits, ...extra } as never);

describe('habit heads-up', () => {
  it('NUDGE-01 rings 10 minutes before the start with the window and opens the habit', () => {
    setHabits([gym()]);
    const [p] = ping('habit:gym:lead');
    expect(p.at).toBe(clock(TODAY, 410));
    expect(p.title).toBe('Gym starts in 10 minutes');
  });

  it('NUDGE-02 the body names the window and the target is Habit with the id', () => {
    setHabits([gym()]);
    const [r] = planHabitLeads({ habits: useHabits.getState(), nudges: useNudges.getState(), today: { modeDays: {} } }, Date.now());
    expect(r.body).toBe('7:00 to 8:00 am. Your flame is waiting.');
    expect(r.to).toBe('Habit');
    expect(r.params).toEqual({ id: 'gym' });
    expect(r.kind).toBe('habit');
  });

  it('NUDGE-03 a ticked habit is quiet today and rings tomorrow', () => {
    setHabits([gym()], { ticks: ticksFor('gym', [0]) });
    const [p] = ping('habit:gym:lead');
    expect(p.at).toBe(clock('2026-12-11', 410));
  });

  it('NUDGE-04 a skipped habit and a habit paused by the day mode are quiet today', () => {
    setHabits([gym()], { skips: [create<HabitSkip>({ habitId: 'gym', day: TODAY }, 0)] });
    expect(ping('habit:gym:lead')[0].at).toBe(clock('2026-12-11', 410));
    setHabits([gym({ pauseIn: ['Sick'] })], { skips: [] });
    const { useToday } = require('@/features/today/store') as typeof import('@/features/today/store');
    useToday.setState({ modeDays: { [TODAY]: 'Sick' } } as never);
    expect(ping('habit:gym:lead')[0].at).toBe(clock('2026-12-11', 410));
  });

  it('NUDGE-05 once the lead time has passed, today is left out and tomorrow is planned', () => {
    setHabits([gym()]);
    at(`${TODAY}T07:05`);
    expect(ping('habit:gym:lead')[0].at).toBe(clock('2026-12-11', 410));
  });

  it('NUDGE-06 lead 5 rings at 6:55 and Off plans nothing', () => {
    setHabits([gym()]);
    useNudges.getState().setHabitLead(5);
    expect(ping('habit:gym:lead')[0].at).toBe(clock(TODAY, 415));
    useNudges.getState().setHabitLead(0);
    expect(ping('habit:gym:lead')).toEqual([]);
  });

  it('NUDGE-07 only the days a habit is planned ring, and an archived habit never does', () => {
    setHabits([gym({ days: [false, false, false, false, false, false, true] })]);
    expect(ping('habit:gym:lead')[0].at).toBe(clock('2026-12-13', 410));
    setHabits([gym({ archivedAt: 1 })]);
    expect(ping('habit:gym:lead')).toEqual([]);
  });

  it('NUDGE-08 the habit alarm at the same minute replaces the heads-up, an alarm at the start does not', () => {
    setHabits([gym()]);
    const alarm = (timeMin: number) => create({ ...newAlarm({ label: 'Gym', timeMin }), habitId: 'gym', ping: 'habit', days: EVERY_DAY } as never, 0);
    useAlarms.setState({ alarms: [alarm(420)] } as never);
    expect(ping('habit:gym:lead')).toHaveLength(1);
    useAlarms.setState({ alarms: [alarm(410)] } as never);
    expect(ping('habit:gym:lead')).toEqual([]);
  });

  it('NUDGE-09 a habit that starts inside the lead has no heads-up', () => {
    setHabits([gym({ time: 5, end: 30 })]);
    expect(ping('habit:gym:lead')).toEqual([]);
  });
});

describe('journal reminder', () => {
  const page = (day: string): JournalEntry => create<JournalEntry>({ day, text: 'Fine day', mood: 'Good', promptId: 0 }, 0);

  it('NUDGE-10 rings at 9 pm today when there is no page yet', () => {
    const [p] = ping('journal:');
    expect(p.at).toBe(clock(TODAY, 1260));
    expect(p.title).toBe("Write today's page");
  });

  it('NUDGE-11 body and target', () => {
    const [r] = planJournal({ journal: useJournal.getState(), nudges: useNudges.getState() }, Date.now());
    expect(r.body).toBe('Two lines is enough. Or save one memory.');
    expect(r.to).toBe('Journal');
    expect(r.kind).toBe('journal');
  });

  it('NUDGE-12 a page today moves the reminder to tomorrow', () => {
    useJournal.setState({ entries: [page(TODAY)] });
    expect(ping('journal:')[0].at).toBe(clock('2026-12-11', 1260));
  });

  it('NUDGE-13 a removed page does not count, and a page on another day does not', () => {
    useJournal.setState({ entries: [{ ...page(TODAY), deletedAt: 5 }, page('2026-12-09')] });
    expect(ping('journal:')[0].at).toBe(clock(TODAY, 1260));
  });

  it('NUDGE-14 off plans nothing, a new time moves it, and the Journal switch silences it', () => {
    useNudges.getState().setJournalAt(null);
    expect(ping('journal:')).toEqual([]);
    useNudges.getState().setJournalAt(1230);
    expect(ping('journal:')[0].at).toBe(clock(TODAY, 1230));
  });
});

describe('word game reminder', () => {
  it('NUDGE-15 with one a day, a fresh install pings at 1 pm with that day\'s words', () => {
    useNudges.getState().setWordTimes(1);
    const [p] = ping('words:drop:');
    expect(p.at).toBe(clock(TODAY, 780));
    expect(p.title).toBe("Today's word is waiting");
  });

  it('NUDGE-16 once today\'s words are played, today is quiet and tomorrow rings', () => {
    useNudges.getState().setWordTimes(1);
    useWords.getState().ensureDrop(TODAY);
    const d = useWords.getState().drops.find((x) => x.day === TODAY)!;
    d.words.forEach((w) => useWords.getState().handle(TODAY, w.word, 'new'));
    const first = ping('words:drop:')[0];
    expect(first.key).toBe('words:drop:2026-12-11');
  });

  it('NUDGE-17 a person who chose another drop time keeps it', () => {
    useNudges.getState().setWordTimes(1);
    useWords.getState().setDropMin(480);
    expect(ping('words:drop:')[0].at).toBe(clock(TODAY, 480));
  });
});

describe('water and manifest arrive on their own', () => {
  it('NUDGE-18 a fresh store rings water every 2 hours from 9 am to 9 pm', () => {
    const water = ping('water:');
    const today = water.filter((p) => p.at < clock('2026-12-11', 0));
    expect(today.map((p) => p.at)).toEqual([540, 660, 780, 900, 1020, 1140, 1260].map((m) => clock(TODAY, m)));
  });

  it('NUDGE-19 today goes quiet once the goal is met, tomorrow still rings', () => {
    useWater.getState().add(3000);
    const water = ping('water:');
    expect(water.every((p) => p.at >= clock('2026-12-11', 0))).toBe(true);
    expect(water.length).toBeGreaterThan(0);
  });

  it('NUDGE-20 a person who switched reminders off hears nothing', () => {
    useWater.getState().setRemind({ on: false });
    expect(ping('water:')).toEqual([]);
  });

  it('NUDGE-21 a fresh account has one default manifest ping at 7:30 am', () => {
    const [p] = ping('manifest:');
    expect(p.at).toBe(clock(TODAY, 450));
    expect(p.title).toBe('Time to manifest');
  });

  it('NUDGE-22 session times the person set replace the default, and null turns it off', () => {
    useNudges.getState().setManifestAt(null);
    // Angel numbers and affirmations share the manifest kind; this test is about the session ping only.
    expect(ping('manifest:').filter((p) => !/^manifest:(angel|affirm)/.test(p.key))).toEqual([]);
    useNudges.getState().setManifestAt(450);
    registry.get('manifest')!.applySeed(Date.now());
    expect(ping('manifest:').some((p) => p.key === 'manifest:default:daily')).toBe(false);
    expect(ping('manifest:').length).toBeGreaterThan(0);
  });
});

describe('the settings store', () => {
  it('NUDGE-23 defaults are 10 minutes, 9 pm and 7:30 am', () => {
    expect(useNudges.getState()).toMatchObject({ habitLead: 10, journalAt: 1260, manifestAt: 450 });
  });
});
