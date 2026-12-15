import '@/features';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const realFs = require('node:fs') as { statSync: (p: string) => { size: number }; readFileSync: (p: string) => { subarray: (a: number, b: number) => { toString: () => string } } };
import path from 'node:path';

import { makeData, makeHabit, settled, tickOn } from '@/features/habits/__tests__/helpers';
import { addRestPass, repairableDay } from '@/features/habits/actions';
import { skyLayers, skyLookOf } from '@/features/habits/road-art';
import { useHabits } from '@/features/habits/store';
import { replay, mainStreak } from '@/features/habits/streak';
import { STYLES, styleOf } from '@/features/today/confetti';
import { PAID_THEME_IDS } from '@/theme/paid';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { addDays } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { balanceNow, buy, whyNot } from '../actions';
import { payJar, shardsToFreeze } from '../hookActions';
import { mysteryPick } from '../hooks';
import { jarGrowth } from '../jar';
import { FREEZE_CAP, ITEMS, itemOf, MYSTERY_POOL } from '../items';
import { POSTCARD_IDS, postcardXml } from '../postcards';
import { aheadTowns, giftAt, LAP, reachedTowns, shardsFromLevels, stopLabel, stopOf, TOWNS } from '../route';
import { resetSparkSummary } from '../selectors';
import { ownedOf, useSparkStore } from '../store';

const TODAY = '2026-12-10';
const d = (n: number) => addDays(TODAY, n);
const summary = () => stat('spark.summary')!;

function setHabits(offsets: number[]) {
  const habit = makeHabit({ id: 'a', activeFrom: d(-400), flameFrom: d(-400) });
  useHabits.setState(settled(makeData({ habits: [habit], ticks: offsets.map((o) => tickOn('a', d(o))), target: 1 })));
}

beforeEach(() => {
  useTestClock(`${TODAY}T10:20`);
  registry.resetAll();
  resetSparkSummary();
});

describe('the road trip', () => {
  it('SPARK-140 the route is Around the world from Dubai and level 24 is home again as Lap 2', () => {
    expect(TOWNS.map((t) => t.name)).toEqual(['Dubai', 'Muscat', 'Mumbai', 'Goa', 'Colombo', 'Bali', 'Singapore', 'Bangkok', 'Hanoi', 'Tokyo', 'Seoul', 'Sydney', 'Queenstown', 'Honolulu', 'San Francisco', 'New York', 'Rio de Janeiro', 'Cape Town', 'Marrakech', 'Lisbon', 'Paris', 'Rome', 'Istanbul', 'Kathmandu']);
    expect(stopOf(0).town.name).toBe('Dubai');
    expect(stopOf(23).town.name).toBe('Kathmandu');
    expect(stopOf(LAP)).toMatchObject({ lap: 2, lapLabel: 'Lap 2' });
    expect(stopLabel(LAP)).toBe('Dubai, Lap 2');
    expect(stopLabel(LAP + 2)).toBe('Mumbai, Lap 2');
    expect(stopOf(5).lapLabel).toBe('');
  });

  it('SPARK-141 every reached town is a postcard with its own drawing', () => {
    expect(POSTCARD_IDS).toHaveLength(LAP);
    const seen = new Set(TOWNS.map((t) => postcardXml(t.id)));
    expect(seen.size).toBe(LAP);
    for (const t of TOWNS) expect(postcardXml(t.id)).toMatch(/^<defs>.*<rect/s);
    expect(reachedTowns(7).map((t) => t.name)).toEqual(['Dubai', 'Muscat', 'Mumbai', 'Goa', 'Colombo', 'Bali', 'Singapore', 'Bangkok']);
    expect(aheadTowns(7)[0]!.name).toBe('Hanoi');
    expect(reachedTowns(60)).toHaveLength(LAP);
  });

  it('SPARK-142 every third level gives a freeze shard, and 5 shards make a freeze', () => {
    expect([1, 2, 3, 6, 9].map(giftAt)).toEqual([null, null, 'shard', 'shard', 'shard']);
    expect(shardsFromLevels(14)).toBe(4);
    useSparkStore.setState({ before: needFor(15) });
    expect(summary().level.level).toBe(15);
    expect(summary().shards).toBe(5);
    useHabits.setState(settled(makeData({ habits: [makeHabit({ id: 'a' })], ticks: [], target: 1 })));
    expect(shardsToFreeze()).toEqual({ ok: true });
    expect(summary().shards).toBe(0);
    expect(summary().boughtFreezes).toBe(1);
    expect(shardsToFreeze()).toEqual({ ok: false, reason: 'You need 5 more shards.' });
  });

  it('SPARK-143 unspent Spark grows 2% a week, up to 50, and is paid once a week into the balance only', () => {
    expect(jarGrowth(1000)).toBe(20);
    expect(jarGrowth(99)).toBe(1);
    expect(jarGrowth(49)).toBe(0);
    expect(jarGrowth(100000)).toBe(50);
    useSparkStore.setState({ before: 1000 });
    expect(summary().jarNext).toBe(20);
    expect(payJar()).toBe(20);
    expect(payJar()).toBe(0);
    expect(summary().jar).toBe(20);
    expect(summary().balance).toBe(1020);
    expect(summary().lifetime).toBe(1000);
    useTestClock(`${addDays(TODAY, 7)}T10:00`);
    resetSparkSummary();
    expect(payJar(addDays(TODAY, 7))).toBe(20);
    expect(summary().balance).toBe(1040);
  });

  it('SPARK-146 a phone with nothing earned writes nothing to the jar', () => {
    expect(payJar()).toBe(0);
    expect(useSparkStore.getState().rewards).toEqual([]);
  });
});

const needFor = (n: number) => 50 * n * (n + 1);

describe('shop: helpers', () => {
  it('SPARK-150 the prices are as promised and bought freezes stay capped at 3', () => {
    const cost = (id: string) => itemOf(id)!.cost;
    expect([cost('freeze'), cost('repair'), cost('rest'), cost('boost'), cost('mystery')]).toEqual([400, 1000, 250, 150, 150]);
    for (const id of PAID_THEME_IDS) expect(cost(`theme:${id}`)).toBeGreaterThanOrEqual(500);
    for (const id of PAID_THEME_IDS) expect(cost(`theme:${id}`)).toBeLessThanOrEqual(1500);
    expect(ITEMS.filter((i) => i.slot === 'sky').map((i) => i.cost)).toEqual([600, 600, 600]);
    for (const i of ITEMS.filter((x) => x.slot === 'sound' || x.slot === 'confetti')) { expect(i.cost).toBeGreaterThanOrEqual(150); expect(i.cost).toBeLessThanOrEqual(300); }
    expect(FREEZE_CAP).toBe(3);
  });

  it('SPARK-151 a streak that broke yesterday can be bought back for 1,000, and not once the break is older', () => {
    // Lit three days, yesterday missed, today open.
    setHabits([-4, -3, -2]);
    useSparkStore.setState({ before: 1500 });
    expect(repairableDay()).toBe(d(-1));
    const had = balanceNow();
    expect(buy('repair')).toMatchObject({ ok: true });
    expect(balanceNow()).toBe(had - 1000);
    const s = useHabits.getState();
    expect(replay(s.snapshots, s.boughtFreezes).status.get(d(-1))).toBe('frozen');
    expect(mainStreak(s, {}, TODAY).n).toBe(3);
    expect(repairableDay()).toBeNull();
    expect(whyNot('repair')).toBe('There is no broken streak to repair.');
  });

  it('SPARK-152 a repair is refused when the break is more than a day old or the Spark is short', () => {
    setHabits([-6, -5, -4]);
    useSparkStore.setState({ before: 1500 });
    expect(repairableDay()).toBeNull();
    expect(buy('repair')).toEqual({ ok: false, reason: 'There is no broken streak to repair.' });
    setHabits([-4, -3, -2]);
    useSparkStore.setState({ before: 0 });
    const short = 1000 - balanceNow();
    expect(short).toBeGreaterThan(0);
    expect(buy('repair')).toEqual({ ok: false, reason: `You need ${short} more Spark.` });
    expect(useSparkStore.getState().spent).toEqual([]);
  });

  it('SPARK-153 a rest day pass plans a day off: the streak holds, no freeze is used, nothing is earned for it', () => {
    setHabits([-3, -2, -1]);
    useSparkStore.setState({ before: 1000 });
    expect(whyNot('rest', TODAY)).toBe('Pick a day after today.');
    expect(whyNot('rest', d(70))).toBe('Pick a day within the next 60 days.');
    expect(buy('rest')).toEqual({ ok: false, reason: 'Pick a day first.' });
    const had = balanceNow();
    expect(buy('rest', d(2))).toMatchObject({ ok: true });
    expect(balanceNow()).toBe(had - 250);
    expect(whyNot('rest', d(2))).toBe('That day is already a day off.');
    // Three days on: today and tomorrow missed, the day off in between holds the line.
    useTestClock(`${d(3)}T10:00`);
    const h = useHabits.getState();
    h.settle();
    const s = useHabits.getState();
    const r = replay(s.snapshots, s.boughtFreezes);
    expect(r.status.get(d(2))).toBe('rest');
    expect(r.freezes).toBe(0);
    expect(r.bought).toBe(0);
  });

  it('SPARK-154 a rest pass is saved as a bought record without a freeze in hand', () => {
    setHabits([-3, -2, -1]);
    addRestPass(d(4));
    const s = useHabits.getState();
    expect(s.boughtFreezes).toHaveLength(1);
    expect(replay(s.snapshots, s.boughtFreezes).bought).toBe(0);
  });
});

describe('shop: looks', () => {
  it('SPARK-155 a mystery box gives one look you do not own, the same one for the same purchase id', () => {
    expect(mysteryPick('abc', [])).toBe(mysteryPick('abc', []));
    expect(MYSTERY_POOL).not.toContain('confetti:fireworks');
    const picks = new Set(Array.from({ length: 80 }, (_, i) => mysteryPick(`p${i}`, [])));
    expect(picks.size).toBeGreaterThan(5);
    expect(mysteryPick('abc', MYSTERY_POOL.filter((id) => id !== 'sky:rain'))).toBe('sky:rain');
    expect(mysteryPick('abc', MYSTERY_POOL)).toBeNull();
    useSparkStore.setState({ before: 1000, owned: MYSTERY_POOL.filter((id) => id !== 'sound:pop') });
    const r = buy('mystery');
    expect(r).toMatchObject({ ok: true, got: { id: 'sound:pop' } });
    expect(ownedOf(useSparkStore.getState())).toContain('sound:pop');
    expect(buy('mystery')).toEqual({ ok: false, reason: 'You own every look.' });
  });

  it('SPARK-156 a theme, sky, sound or confetti style is locked until it is bought and then kept', () => {
    useSparkStore.setState({ before: 2000 });
    expect(ownedOf(useSparkStore.getState())).toEqual([]);
    expect(buy('theme:chai')).toMatchObject({ ok: true });
    expect(ownedOf(useSparkStore.getState())).toContain('theme:chai');
    expect(whyNot('theme:chai')).toBe('You already have it.');
    expect(stat('spark.owned')).toContain('theme:chai');
  });

  it('SPARK-157 a seasonal look is only on sale in its season, and kept after', () => {
    useTestClock('2026-12-16T10:00');
    resetSparkSummary();
    useSparkStore.setState({ before: 2000 });
    // Mid December: the New Year season is on, a week before its first day.
    expect(buy('confetti:fireworks')).toMatchObject({ ok: true });
    expect(whyNot('confetti:colours')).toBe('Only on sale in the Holi season.');
    expect(whyNot('confetti:snow')).toBeNull();
  });

  it('SPARK-158 the three skies draw their own layers and a worn id names the sky', () => {
    expect(skyLookOf('sky:aurora')).toBe('aurora');
    expect(skyLookOf('sky:city')).toBe('city');
    expect(skyLookOf(null)).toBeNull();
    expect(skyLookOf('sky:nope')).toBeNull();
    expect(skyLayers('aurora', 102, 600).every((l) => l.t === 'path')).toBe(true);
    expect(skyLayers('rain', 102, 600).every((l) => l.t === 'line')).toBe(true);
    expect(skyLayers('city', 102, 600).some((l) => l.t === 'rect')).toBe(true);
    expect(skyLayers('rain', 102, 600)).toEqual(skyLayers('rain', 102, 600));
  });

  it('SPARK-159 the four tick sounds are real files under 30 KB', () => {
    for (const name of ['pop', 'chime', 'marimba', 'sparkle']) {
      const file = path.resolve(__dirname, `../../../../assets/sounds/tick-${name}.wav`);
      expect(realFs.statSync(file).size).toBeLessThan(30 * 1024);
      expect(realFs.readFileSync(file).subarray(0, 4).toString()).toBe('RIFF');
    }
  });

  it('SPARK-169 every confetti style has colours and unknown ones fall back to the classic', () => {
    for (const id of ['stars', 'hearts', 'rainbow', 'fireworks', 'colours', 'lanterns', 'crescents', 'diyas', 'snow']) {
      expect(STYLES[id]!.colors.length).toBeGreaterThan(2);
      expect(itemOf(`confetti:${id}`)).toBeTruthy();
    }
    expect(styleOf('confetti:stars')).toBe(STYLES.stars);
    expect(styleOf(null)).toBe(STYLES.classic);
    expect(styleOf('confetti:nope')).toBe(STYLES.classic);
  });
});
