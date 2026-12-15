import '@/features';
import { useTestClock } from '../../../../test/clock';
import { toTriggers, type PingRequest } from '@/lib/notify';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { addDays, atMin, type Min } from '@/lib/time';

import { makeHabit, tickOn, TODAY } from '@/features/habits/__tests__/helpers';
import { planHabitLeads } from '@/features/habits/planners';
import { useHabits } from '@/features/habits/store';
import { planJournal } from '@/features/journal/planners';
import { planSquad } from '@/features/squad/planners';
import { empty as squadEmpty, type Person, type SquadData } from '@/features/squad/store';
import { useWater } from '@/features/water/store';
import '@/features/water/planners';
import { planPreview } from '@/lib/notify';

import { DAILY_CAP, goldenOn, planExtras as planAll } from '../planners';
import { toneOf } from '../read';
import { useNudges, TONES, type Tone } from '../store';
import { BODY_MAX, callDue, fit, eveningLine, goldenHour, habitLead, journal, riskLine, SAMPLE, TITLE_MAX, touchy, water } from '../tone';

const TZ = 'Asia/Dubai';
const at = (hm: string, day = TODAY) => useTestClock(`${day}T${hm}`, TZ);
const clock = (day: string, min: number) => atMin(day, min, TZ);
const gym = (over = {}) => makeHabit({ id: 'gym', name: 'Gym', time: 19 * 60 + 45, end: 20 * 60 + 15, ...over } as never);
const read = (over = {}) => makeHabit({ id: 'read', name: 'Read', time: 21 * 60, end: 21 * 60 + 30, ...over } as never);
const setHabits = (habits: ReturnType<typeof gym>[], ticks: ReturnType<typeof tickOn>[] = []) => useHabits.setState({ habits, ticks } as never);
/** No golden hour unless a test sets one, so the other tests do not depend on the Spark stat. */
let golden: ((day: string) => { from: Min; to: Min } | null) = () => null;
const planExtras = (s: never, at: number) => planAll(s, at, golden);
const snap = () => ({ habits: useHabits.getState(), nudges: useNudges.getState(), today: { modeDays: {} } }) as never;
/** Ticks on each of the last `n` days before today, so a run of that length stands. */
const run = (id: string, n: number) => Array.from({ length: n }, (_, i) => tickOn(id, addDays(TODAY, -1 - i)));

beforeEach(() => {
  registry.resetAll();
  at('10:00');
});

describe('tone setting', () => {
  it('TONE-01 a fresh store speaks Cheeky and holds the three tones', () => {
    expect(useNudges.getState().tone).toBe('Cheeky');
    expect(TONES).toEqual(['Gentle', 'Cheeky', 'Savage']);
    useNudges.getState().setTone('Savage');
    expect(useNudges.getState().tone).toBe('Savage');
  });

  it('TONE-02 a snapshot with no tone reads as plain Gentle, a saved store without the key as Cheeky', () => {
    expect(toneOf({})).toBe('Gentle');
    expect(toneOf({ nudges: {} })).toBe('Cheeky');
    expect(toneOf({ nudges: { tone: 'Savage' } })).toBe('Savage');
  });

  it('TONE-03 each tone has a sample line within the limits', () => {
    for (const t of TONES) {
      expect(SAMPLE[t].title.length).toBeLessThan(TITLE_MAX);
      expect(SAMPLE[t].body.length).toBeLessThan(BODY_MAX);
    }
    expect(new Set(TONES.map((t) => SAMPLE[t].title)).size).toBe(3);
  });
});

describe('copy', () => {
  const NAMES = ['Gym', 'A very long habit name that goes on and on and on and on and on', 'Ayşe-Nur Özdemir-Karabulut the third of her name and all of her kin'];
  it('TONE-10 every line of every tone stays under 60 characters for a title and 90 for a body, with long names', () => {
    for (const tone of TONES as readonly Tone[]) {
      for (const n of NAMES) {
        const lines = [
          habitLead(tone, { name: n, lead: 10, range: '7:00 to 8:00 am', savage: true }),
          eveningLine(tone, { stop: n, savage: true }),
          riskLine(tone, { n: 123, stop: n, savage: true }),
          callDue(tone, { name: n, since: 123, every: 14, savage: true }),
          callDue(tone, { name: n, since: null, every: 14, savage: true }),
          water(tone, { soFar: '1.25 L' }),
          journal(tone, { offerMemory: true }),
          goldenHour(tone, { endText: '12:30 pm' }),
        ];
        for (const l of lines) {
          expect(l.title.length).toBeLessThan(TITLE_MAX);
          expect(l.body.length).toBeLessThan(BODY_MAX);
          expect(l.title.trim()).not.toBe('');
        }
      }
    }
  });

  it('TONE-11 the lines use the real data', () => {
    expect(habitLead('Gentle', { name: 'Gym', lead: 10, range: '7:45 to 8:15 pm' })).toEqual({ title: 'Gym starts in 10 minutes', body: '7:45 to 8:15 pm. Your flame is waiting.' });
    expect(habitLead('Cheeky', { name: 'Gym', lead: 5, range: '7:45 to 8:15 pm' }).title).toBe('Gym in 5 min. Chop chop.');
    expect(eveningLine('Cheeky', { stop: 'Feed birds' })).toEqual({ title: 'Your flame is shivering 🥶', body: 'One tick warms it up. Feed birds is right there.' });
    expect(riskLine('Cheeky', { n: 6, stop: null }).title).toBe('6 days. Do not make it awkward.');
    expect(riskLine('Gentle', { n: 1, stop: null }).title).toBe('Your 1 day streak needs one tick');
    expect(callDue('Cheeky', { name: 'Asha', since: 21, every: 14 })).toEqual({ title: 'Asha is due a call', body: '21 days since you spoke. Two minutes?' });
    expect(callDue('Savage', { name: 'Asha', since: 21, every: 14, savage: true })).toEqual(callDue('Cheeky', { name: 'Asha', since: 21, every: 14 }));
    expect(callDue('Gentle', { name: 'Asha', since: 21, every: 14 }).body).toBe('It has been 21 days. A short call is enough.');
    expect(goldenHour('Cheeky', { endText: '6 pm' }).title).toBe('Golden hour. Everything pays double till 6 pm.');
  });

  it('TONE-12 Savage only speaks when the day allows it and the thing is safe to tease', () => {
    expect(habitLead('Savage', { name: 'Gym', lead: 10, range: 'x' }).title).toBe(habitLead('Cheeky', { name: 'Gym', lead: 10, range: 'x' }).title);
    expect(habitLead('Savage', { name: 'Gym', lead: 10, range: 'x', savage: true }).title).toBe('The dumbbells filed a missing person report');
    for (const name of ['Take medicine', 'Vitamins', 'Physio', 'Doctor visit', 'Insulin']) {
      expect(touchy(name)).toBe(true);
      expect(habitLead('Savage', { name, lead: 10, range: 'x', savage: true })).toEqual(habitLead('Cheeky', { name, lead: 10, range: 'x' }));
      expect(eveningLine('Savage', { stop: name, savage: true })).toEqual(eveningLine('Cheeky', { stop: name }));
    }
    expect(touchy('Feed birds')).toBe(false);
    expect(callDue('Savage', { name: 'Asha', since: 3, every: 14 })).toEqual(callDue('Cheeky', { name: 'Asha', since: 3, every: 14 }));
    // Health and the journal are never Savage.
    expect(water('Savage', { soFar: '1 L' })).toEqual(water('Cheeky', { soFar: '1 L' }));
    expect(journal('Savage', { offerMemory: false })).toEqual(journal('Cheeky', { offerMemory: false }));
    expect(goldenHour('Savage', { endText: '6 pm' })).toEqual(goldenHour('Cheeky', { endText: '6 pm' }));
  });
});

describe('habit heads-up per tone', () => {
  it('TONE-20 the default tone is Cheeky and uses the stop name and its window', () => {
    setHabits([gym()]);
    const [r] = planHabitLeads(snap(), Date.now());
    expect(r.title).toBe('Gym in 10 min. Chop chop.');
    expect(r.body).toBe('7:45 to 8:15 pm. Your flame is watching.');
  });

  it('TONE-21 Savage speaks only today with nothing ticked, as a separate one-off', () => {
    useNudges.getState().setTone('Savage');
    setHabits([gym(), read()]);
    const out = planHabitLeads(snap(), Date.now());
    const repeat = out.find((r) => r.key === 'habit:gym:lead')!;
    const today = out.find((r) => r.key === 'habit:gym:lead:today')!;
    expect(today.title).toBe('The dumbbells filed a missing person report');
    expect(today.when).toEqual({ type: 'once', at: clock(TODAY, 19 * 60 + 35) });
    expect(repeat.skip).toContain(TODAY);
    expect(repeat.title).toBe('Gym in 10 min. Chop chop.');
  });

  it('TONE-22 once something is ticked today, Savage is gone for the day', () => {
    useNudges.getState().setTone('Savage');
    setHabits([gym(), read()], [tickOn('read', TODAY)]);
    const out = planHabitLeads(snap(), Date.now());
    expect(out.find((r) => r.key === 'habit:gym:lead:today')).toBeUndefined();
    expect(out.find((r) => r.key === 'habit:gym:lead')!.title).not.toContain('missing person');
  });

  it('TONE-23 a medicine habit is never teased, even on a day with nothing ticked', () => {
    useNudges.getState().setTone('Savage');
    setHabits([gym({ id: 'med', name: 'Take medicine' })]);
    const out = planHabitLeads(snap(), Date.now());
    expect(out.map((r) => r.key)).toEqual(['habit:med:lead']);
  });
});

describe('evening, streak and golden hour pings', () => {
  it('TONE-30 nothing ticked rings at 6 pm with the first open stop, and stops once something is ticked', () => {
    setHabits([gym(), read()]);
    const [e] = planExtras(snap(), Date.now());
    expect(e.key).toBe(`habit:evening:${TODAY}`);
    expect(e.when).toEqual({ type: 'once', at: clock(TODAY, 18 * 60) });
    expect(e.body).toContain('Gym');
    setHabits([gym(), read()], [tickOn('read', TODAY)]);
    expect(planExtras(snap(), Date.now()).find((r) => r.key.startsWith('habit:evening'))).toBeUndefined();
  });

  it('TONE-31 the evening ping does not exist after 6 pm or on a rest day', () => {
    setHabits([gym()]);
    at('18:01');
    expect(planExtras(snap(), Date.now())).toEqual([]);
    at('10:00');
    setHabits([gym({ days: [false, false, false, false, false, false, false] })]);
    expect(planExtras(snap(), Date.now())).toEqual([]);
  });

  it('TONE-32 a streak that ends tonight warns at 8:30 pm with its length, and is gone once lit', () => {
    setHabits([gym()], run('gym', 6));
    const r = planExtras(snap(), Date.now()).find((x) => x.key.startsWith('habit:risk'))!;
    expect(r.title).toBe('6 days. Do not make it awkward.');
    expect(r.when).toEqual({ type: 'once', at: clock(TODAY, 20 * 60 + 30) });
    setHabits([gym()], [...run('gym', 6), tickOn('gym', TODAY)]);
    expect(planExtras(snap(), Date.now())).toEqual([]);
  });

  it('TONE-33 a run of one day is not worth a warning', () => {
    setHabits([gym()], run('gym', 1));
    expect(planExtras(snap(), Date.now()).find((x) => x.key.startsWith('habit:risk'))).toBeUndefined();
  });

  describe('golden hour', () => {
    it('TONE-40 without a golden hour there is no golden ping and nothing throws', () => {
      golden = () => null;
      setHabits([gym()]);
      expect(planExtras(snap(), Date.now()).find((x) => x.key.startsWith('habit:golden'))).toBeUndefined();
    });

    it('TONE-41 an hour that starts later today rings at its start, Cheeky says when it ends', () => {
      golden = () => ({ from: (16 * 60) as Min, to: (18 * 60) as Min });
      setHabits([gym()]);
      const g = planExtras(snap(), Date.now()).find((x) => x.key === `habit:golden:${TODAY}`)!;
      expect(g.when).toEqual({ type: 'once', at: clock(TODAY, 16 * 60) });
      expect(g.title).toBe('Golden hour. Everything pays double till 6 pm.');
    });

    it('TONE-42 at most 2 extra pings a day: the streak first, golden hour second, the evening one drops', () => {
      golden = () => ({ from: (16 * 60) as Min, to: (18 * 60) as Min });
      setHabits([gym()], run('gym', 6));
      const keys = planExtras(snap(), Date.now()).filter((r) => r.key.includes(TODAY)).map((r) => r.key.split(':')[1]);
      expect(keys).toEqual(['risk', 'golden']);
      expect(keys).toHaveLength(DAILY_CAP);
    });

    it('TONE-45 tomorrow golden hour rings too, and the Spark stat shape is read (day, startMin, endMin)', () => {
      golden = goldenOn;
      setHabits([gym()]);
      const out = planExtras(snap(), Date.now());
      const tomorrow = out.find((x) => x.key === `habit:golden:${addDays(TODAY, 1)}`);
      const real = stat('spark.goldenHour' as never, undefined as never, clock(addDays(TODAY, 1), 12 * 60)) as { startMin: number; endMin: number } | null;
      if (!real) return;
      expect(tomorrow!.when).toEqual({ type: 'once', at: clock(addDays(TODAY, 1), real.startMin) });
      golden = () => null;
    });
  });

  it('TONE-43 never inside quiet hours: a 6 pm ping with quiet from 5 to 7 pm does not ring in them', () => {
    setHabits([gym()], run('gym', 6));
    const reqs: PingRequest[] = planExtras(snap(), Date.now());
    const quiet = { on: true, from: (17 * 60) as Min, to: (19 * 60) as Min };
    const ts = toTriggers(reqs, { at: Date.now(), tz: TZ, quiet, briefOn: true, exact: false });
    const inQuiet = (ms: number) => ms >= clock(TODAY, 17 * 60) && ms < clock(TODAY, 19 * 60);
    expect(ts.filter((t) => t.key.startsWith('habit:evening') && inQuiet(t.at))).toEqual([]);
  });

  it('TONE-44 Savage tone says the streak line only with nothing ticked', () => {
    useNudges.getState().setTone('Savage');
    const walk = makeHabit({ id: 'walk', name: 'Walk', time: 18 * 60 + 30 } as never);
    const past = [...run('gym', 6), ...run('read', 6)];
    setHabits([gym(), read(), walk], past);
    useHabits.setState({ target: 3 } as never);
    // Three needed a day, so two ticks a day would not hold a run: tick all three in the past.
    setHabits([gym(), read(), walk], [...past, ...run('walk', 6)]);
    useHabits.setState({ target: 3 } as never);
    expect(planExtras(snap(), Date.now()).find((x) => x.key.startsWith('habit:risk'))!.title).toBe('6 days. Zero ticks today. Bold.');
    setHabits([gym(), read(), walk], [...past, ...run('walk', 6), tickOn('read', TODAY)]);
    useHabits.setState({ target: 3 } as never);
    expect(planExtras(snap(), Date.now()).find((x) => x.key.startsWith('habit:risk'))!.title).toBe('6 days. Do not make it awkward.');
  });
});

describe('calls, water and the journal', () => {
  const squad = (everyDays: number, lastDaysAgo: number | null, name = 'Asha Rao'): SquadData => {
    const p = create<Person>({ name, rel: 'Friend', everyDays } as never, 0);
    const calls = lastDaysAgo === null ? [] : [create({ personId: p.id, at: Date.now() - lastDaysAgo * 86_400_000, source: 'manual' } as never, 0)];
    return { ...squadEmpty(), people: [p], calls } as never;
  };
  it('TONE-50 the call ping on the due day names the person and the days since the last call', () => {
    at('10:00');
    const out = planSquad(squad(14, 14), Date.now(), 'Cheeky');
    const r = out.find((x) => x.key.endsWith(':call'))!;
    expect(r.title).toBe('Asha is due a call');
    expect(r.body).toBe('14 days since you spoke. Two minutes?');
  });

  it('TONE-51 Savage never teases about a person: a call ping reads as Cheeky on every day', () => {
    at('10:00');
    const today = planSquad(squad(14, 14), Date.now(), 'Savage', true).find((x) => x.key.endsWith(':call'))!;
    expect(today.title).toBe('Asha is due a call');
    expect(planSquad(squad(14, 14), Date.now(), 'Savage', false).find((x) => x.key.endsWith(':call'))!.title).toBe('Asha is due a call');
    expect(planSquad(squad(14, 10), Date.now(), 'Savage', true).find((x) => x.key.endsWith(':call'))!.title).toBe('Asha is due a call');
  });

  it('TONE-52 water reads the litres so far in Cheeky and keeps the plain line in Gentle', () => {
    useWater.setState({ remind: { on: true, start: 9 * 60, end: 20 * 60, gapMin: 120 }, entries: [], goalHistory: [] } as never);
    at('08:00');
    useNudges.getState().setTone('Gentle');
    expect(planPreview().find((p) => p.key.startsWith('water:'))!.title).toBe('Water');
    useNudges.getState().setTone('Cheeky');
    expect(planPreview().find((p) => p.key.startsWith('water:'))!.title).toBe('Your bottle misses you');
    useNudges.getState().setTone('Savage');
    expect(planPreview().find((p) => p.key.startsWith('water:'))!.title).toBe('Your bottle misses you');
  });

  it('TONE-53 the journal ping per tone', () => {
    const s = (tone: Tone) => ({ journal: { entries: [] }, nudges: { journalAt: 1260, tone }, memories: { memories: [] } }) as never;
    expect(planJournal(s('Gentle'), Date.now())[0].title).toBe("Write today's page");
    expect(planJournal(s('Cheeky'), Date.now())[0].title).toBe("Today's page is blank");
    expect(planJournal(s('Savage'), Date.now())[0].body).toBe('Two lines is enough. Or save one memory. Go on.');
  });
});

describe('private log', () => {
  it('TONE-60 no copy builder takes private data, and no line mentions it', () => {
    const every = JSON.stringify([...TONES.flatMap((t) => [habitLead(t, { name: 'x', lead: 1, range: 'r', savage: true }), eveningLine(t, { stop: 'x', savage: true }), riskLine(t, { n: 3, stop: null, savage: true }), callDue(t, { name: 'x', since: 1, every: 1, savage: true }), water(t, { soFar: '1 L' }), journal(t, { offerMemory: true }), goldenHour(t, { endText: '6 pm' })]), SAMPLE]);
    expect(every.toLowerCase()).not.toMatch(/private|vault|secret/);
  });
});


describe('nothing is cut short', () => {
  it('TONE-80 a name of any length moves the copy to a shorter template, and nothing ends in an ellipsis', () => {
    for (let len = 1; len <= 120; len += 7) {
      const name = 'Ab'.repeat(len).slice(0, len);
      for (const tone of TONES as readonly Tone[]) {
        const lines = [
          habitLead(tone, { name, lead: 10, range: '7:00 to 8:00 am', savage: true }),
          eveningLine(tone, { stop: name, savage: true }),
          riskLine(tone, { n: 123, stop: name, savage: true }),
          callDue(tone, { name, since: 123, every: 14, savage: true }),
          callDue(tone, { name, since: null, every: 14 }),
        ];
        for (const l of lines) {
          expect(l.title.length).toBeLessThan(TITLE_MAX);
          expect(l.body.length).toBeLessThan(BODY_MAX);
          expect(`${l.title}${l.body}`).not.toContain('…');
        }
      }
    }
    // The short name still gets its own line, a long one gets the plain template.
    expect(callDue('Cheeky', { name: 'Asha', since: 3, every: 14 }).title).toBe('Asha is due a call');
    expect(callDue('Cheeky', { name: 'N'.repeat(70), since: 3, every: 14 }).title).toBe('A call is due');
    expect(habitLead('Gentle', { name: 'N'.repeat(70), lead: 10, range: 'x' }).title).toBe('Starts in 10 min');
    expect(fit(['x'.repeat(80), 'y'.repeat(70)], 60)).toBe('y'.repeat(70));
  });

  it('TONE-81 Savage never teases about a person, whoever they are and whatever the day', () => {
    for (const savage of [true, false, undefined]) {
      expect(callDue('Savage', { name: 'Asha', since: 40, every: 14, savage })).toEqual(callDue('Cheeky', { name: 'Asha', since: 40, every: 14 }));
      expect(callDue('Savage', { name: 'Mum', since: null, every: 7, savage })).toEqual(callDue('Cheeky', { name: 'Mum', since: null, every: 7 }));
    }
  });
});
