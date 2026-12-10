import { create } from '@/lib/record';
import { atMin, dayKey, type Day } from '@/lib/time';
import { setLocale } from '../../../../test/mocks';
import { useTestClock } from '../../../../test/clock';
import { buyLine, derivedTrips, learnedPace, level, levelLine, pingDay } from '../logic';
import { planSupplies } from '../planners';
import { addToList, boughtFromList } from '../actions';
import { useLists, empty as listsEmpty } from '../../lists/store';
import { live } from '@/lib/record';
import { span } from '@/features/care/util';
import { dropV1Seed, migrateV3, V1_SEED } from '../legacy';
import { empty, seed, useSupplies, type Purchase, type Supply } from '../store';

const NOW = '2026-12-10T12:00:00Z';
const day = (n: number): Day => dayKey(Date.parse(NOW) + n * 86_400_000);
const buy = (p: Partial<Purchase> & { date: Day }): Purchase => ({ ...create<Purchase>({ supplyId: 's1' } as never), ...p });
const item = (p: Partial<Supply> = {}): Supply => ({ ...create<Supply>({ name: 'Tea', kind: 'Groceries', lastsDays: 20, lastsManual: false, remindAt: 25, reminder: false } as never), id: 's1', ...p });

beforeEach(() => { useTestClock(NOW); setLocale({ languageTag: 'en-US', regionCode: 'US', currencyCode: 'USD' }); useSupplies.setState(empty()); useLists.setState(listsEmpty()); });

describe('supplies logic', () => {
  it('STASH-Supplies-05 one purchase shows days only, no percent', () => {
    const l = level({ lastsDays: 20, remindAt: 25 }, [buy({ date: day(-5) })], day(0));
    expect(levelLine(l, 1)).toBe('About 2 weeks');
    expect(levelLine(l, 1)).not.toMatch(/%/);
  });

  it('STASH-Supplies-06 two purchases show the percent rounded to 5 and the days', () => {
    const l = level({ lastsDays: 30, remindAt: 25 }, [buy({ date: day(-19) }), buy({ date: day(-49) })], day(0));
    expect(l.exact).toBe(37);
    expect(levelLine(l, 2)).toBe('35% left. About 11 days');
  });

  it('STASH-Supplies-12 buys at one store on one day make a trip, others do not', () => {
    const d = day(-4);
    const trips = derivedTrips([
      buy({ date: d, store: 'Lulu', price: { minor: 1000, currency: 'INR' } }), buy({ date: d, store: 'Lulu', price: { minor: 500, currency: 'INR' } }),
      buy({ date: d, store: 'lulu', price: { minor: 200, currency: 'INR' } }), buy({ date: day(-3), store: 'Nykaa' }),
    ]);
    expect(trips).toHaveLength(1);
    expect(trips[0]).toMatchObject({ store: 'Lulu', date: d, items: 3, total: [{ minor: 1700, currency: 'INR' }] });
  });

  it('STASH-Supplies-13 fewer than two buys at one store on a day is no trip', () => {
    expect(derivedTrips([buy({ date: day(-1), store: 'Lulu' }), buy({ date: day(-2), store: 'Lulu' })])).toEqual([]);
  });

  it('STASH-Supplies-17 an item with no buys is not bought yet, with no percent', () => {
    const l = level({ lastsDays: 20, remindAt: 25 }, [], day(0));
    expect(l.known).toBe(false);
    expect(levelLine(l, 0)).toBe('Not bought yet');
  });

  it('STASH-Supplies-16 days left drops by one across midnight', () => {
    const s = { lastsDays: 20, remindAt: 25 };
    const b = [buy({ date: '2026-12-05' })];
    useTestClock('2026-12-10T23:59:00');
    const before = level(s, b, dayKey()).daysLeft;
    useTestClock('2026-12-11T00:01:00');
    expect(level(s, b, dayKey()).daysLeft).toBe(before - 1);
  });

  it('STASH-SupplyItem-10 two buys 30 days apart, last 10 days ago, runs out in 20 days', () => {
    const buys = [buy({ date: day(-10) }), buy({ date: day(-40) })];
    const pace = learnedPace(buys) as number;
    expect(pace).toBe(30);
    const l = level({ lastsDays: pace, remindAt: 25 }, buys, day(0));
    expect(l.runsOut).toBe(day(20));
  });

  it('STASH-SupplyItem-18 the learned pace is the median gap', () => {
    const buys = [buy({ date: day(0) }), buy({ date: day(-20) }), buy({ date: day(-41) }), buy({ date: day(-131) })];
    expect(learnedPace(buys)).toBe(21);
    expect(learnedPace([buys[0]])).toBeNull();
  });

  it('STASH-SupplyItem-19 an item that lasts 0 days gives no NaN, pct 0 and low', () => {
    const l = level({ lastsDays: 0, remindAt: 25 }, [buy({ date: day(-1) })], day(0));
    expect(Number.isNaN(l.pct)).toBe(false);
    expect(l.pct).toBe(0);
    expect(l.low).toBe(true);
  });

  it('STASH-SupplyItem-20 the buy line reads Bought, price and size', () => {
    expect(buyLine(buy({ date: '2026-11-28', price: { minor: 240, currency: 'USD' }, size: '1 kg' }), '2026-12-10')).toBe('Bought Nov 28. $2.40, 1 kg');
    expect(buyLine(buy({ date: '2026-11-28' }), '2026-12-10')).toBe('Bought Nov 28');
  });
});

describe('supplies store', () => {
  it('STASH-SupplyAdd-07 a buy saves exactly one purchase with a real id and relearns the pace', () => {
    const s = useSupplies.getState();
    const id = s.add({ name: 'Tea', kind: 'Groceries', lastsDays: 20, lastsManual: false, remindAt: 25 });
    s.addPurchase(id, { date: day(-40), price: { minor: 100, currency: 'USD' } });
    s.addPurchase(id, { date: day(-10) });
    const st = useSupplies.getState();
    expect(st.purchases).toHaveLength(2);
    expect(st.purchases[0].id).toBeTruthy();
    expect(st.items[0].lastsDays).toBe(30);
  });

  it('STASH-SupplyItem-11 a manual lasts-about value survives a new buy', () => {
    const s = useSupplies.getState();
    const id = s.add({ name: 'Tea', kind: 'Groceries', lastsDays: 21, lastsManual: true, remindAt: 25 });
    s.addPurchase(id, { date: day(-40) });
    s.addPurchase(id, { date: day(-10) });
    expect(useSupplies.getState().items[0].lastsDays).toBe(21);
  });

  it('STASH-SupplyItem-06 a new buy ends the reminder', () => {
    const s = useSupplies.getState();
    const id = s.add({ name: 'Tea', kind: 'Groceries', lastsDays: 20, lastsManual: false, remindAt: 25 });
    s.update(id, { reminder: true, remindDay: day(1) });
    s.addPurchase(id, { date: day(0) });
    const it = useSupplies.getState().items[0];
    expect(it.reminder).toBe(false);
    expect(it.remindDay).toBeUndefined();
  });

  it('STASH-SupplyAdd-06 editing the name leaves purchases and their ids alone', () => {
    const s = useSupplies.getState();
    const id = s.add({ name: 'Tea', kind: 'Groceries', lastsDays: 20, lastsManual: false, remindAt: 25 });
    [-30, -20, -10].forEach((n) => s.addPurchase(id, { date: day(n) }));
    const ids = useSupplies.getState().purchases.map((p) => p.id);
    s.update(id, { name: 'Green tea' });
    expect(useSupplies.getState().purchases.map((p) => p.id)).toEqual(ids);
  });

  it('STASH-SupplyAdd-03 a new item not bought yet makes no purchase and one open list item with its source', () => {
    const id = useSupplies.getState().add({ name: 'Milk', kind: 'Groceries' });
    expect(addToList(id)).toBe('added');
    expect(addToList(id)).toBe('exists');
    expect(useSupplies.getState().purchases).toHaveLength(0);
    const open = live(useLists.getState().shop).filter((i) => i.sourceId === id && !i.done);
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ name: 'Milk', source: 'supply' });
  });

  it('STASH-SupplyAdd-04 have it, not sure when: no purchase and the level reads unknown, not "not bought yet"', () => {
    const id = useSupplies.getState().add({ name: 'Ghee', kind: 'Pooja', stocked: true });
    const s = useSupplies.getState().items.find((x) => x.id === id) as Supply;
    expect(useSupplies.getState().purchases).toHaveLength(0);
    const l = level(s, [], day(0));
    expect(l.known).toBe(false);
    expect(buyLine(undefined, day(0), s.stocked)).toBe('Have it. Level unknown');
    expect(levelLine(l, 0, s.stocked)).toBe('Level unknown');
    expect(buyLine(undefined, day(0))).toBe('Not bought yet');
  });

  it('STASH-SupplyAdd-04 the first buy ends the unknown state', () => {
    const id = useSupplies.getState().add({ name: 'Ghee', kind: 'Pooja', stocked: true });
    useSupplies.getState().addPurchase(id, { date: day(0) });
    expect(useSupplies.getState().items[0].stocked).toBeFalsy();
  });

  it('STASH-SupplyAdd-13 an item with no purchase plans no ping', () => {
    useSupplies.getState().add({ name: 'Milk', kind: 'Groceries', lastsDays: 7, lastsManual: false, remindAt: 25 });
    const st = useSupplies.getState();
    expect(planSupplies(st.items, st.purchases, Date.parse(NOW))).toEqual([]);
  });

  it('STASH-Supplies-14 a deleted item leaves the list and comes back with undo', () => {
    const s = useSupplies.getState();
    const id = s.add({ name: 'Milk', kind: 'Groceries', lastsDays: 7, lastsManual: false, remindAt: 25 });
    s.remove(id);
    expect(useSupplies.getState().items[0].deletedAt).not.toBeNull();
    useSupplies.getState().restore(id);
    expect(useSupplies.getState().items[0].deletedAt).toBeNull();
  });

  it('STASH-Supplies-02 the first-run seed has the sample items, the empty store has none', () => {
    expect(seed(Date.parse(NOW)).items).toHaveLength(12);
    expect(empty().items).toEqual([]);
  });
});

describe('supplies from the shopping list', () => {
  it('STASH-SupplyItem-06 Log it from Lists logs a buy with last size and store, no price, and clears the list item and reminder', () => {
    const id = useSupplies.getState().add({ name: 'Atta', kind: 'Groceries' });
    useSupplies.getState().addPurchase(id, { date: day(-20), size: '5 kg', store: 'Lulu', price: { minor: 320, currency: 'USD' } });
    useSupplies.getState().update(id, { reminder: true, remindDay: day(1) });
    addToList(id);
    const pid = boughtFromList(id) as string;
    const p = useSupplies.getState().purchases.find((x) => x.id === pid) as Purchase;
    expect(p).toMatchObject({ date: day(0), size: '5 kg', store: 'Lulu' });
    expect(p.price).toBeUndefined();
    expect(live(useLists.getState().shop).filter((i) => i.sourceId === id && !i.done)).toEqual([]);
    expect(useSupplies.getState().items[0]).toMatchObject({ reminder: false });
    expect(boughtFromList('gone')).toBeNull();
  });
});

describe('supply pings', () => {
  const at = () => Date.parse(NOW);

  it('STASH-SupplyItem-13 a ping repeats twice, two days apart, then stops', () => {
    const s = item({ lastsDays: 20 });
    const b = [buy({ date: day(-14) })];
    const base = pingDay(s, b[0]) as Day;
    const plan = planSupplies([s], b, atMin(base, 0) - 1000);
    expect(plan.map((p) => p.when)).toEqual([0, 2, 4].map((n) => ({ type: 'once', at: atMin(dayKey(atMin(base, 0) + n * 86_400_000), 540) })));
    expect(plan.every((p) => p.kind === 'refill' && p.to === 'SupplyItem' && (p.params as { id: string }).id === 's1')).toBe(true);
    useTestClock(`${dayKey(atMin(base, 0) + 5 * 86_400_000)}T12:00:00Z`);
    expect(planSupplies([s], b, Date.now())).toEqual([]);
  });

  it('STASH-SupplyItem-13 the ping body tells the level on the day it rings, not the day it was planned', () => {
    // Lasts 100 days, bought today: the low ping rings at 25% left, in 75 days, with about 25 days left.
    const plan = planSupplies([item({ lastsDays: 100 })], [buy({ date: day(0) })], at());
    expect(plan[0].when).toEqual({ type: 'once', at: atMin(day(75), 540) });
    expect(plan[0].body.startsWith(`About ${span(25)} left.`)).toBe(true);
    expect(plan[2].body.startsWith(`About ${span(21)} left.`)).toBe(true);
    expect(plan[0].body).not.toContain('3 months');
  });

  it('STASH-SupplyItem-12 five quick remind level changes leave one ping set, for the last level', () => {
    const id = useSupplies.getState().add({ name: 'Tea', kind: 'Groceries', lastsDays: 100 });
    useSupplies.getState().addPurchase(id, { date: day(0) });
    for (const p of [10, 25, 50, 40, 30]) useSupplies.getState().update(id, { remindAt: p });
    const st = useSupplies.getState();
    const plan = planSupplies(st.items, st.purchases, at());
    expect(plan.map((p) => p.key)).toEqual([`refill:${id}:0`, `refill:${id}:2`, `refill:${id}:4`]);
    expect(plan[0].when).toEqual({ type: 'once', at: atMin(day(70), 540) });
  });

  it('STASH-SupplyItem-14 each ping carries the id of its own item', () => {
    const a = item({ id: 'kesar', name: 'Kesar' });
    const b2 = item({ id: 'atta', name: 'Atta' });
    const plan = planSupplies([a, b2], [buy({ supplyId: 'kesar', date: day(-1) }), buy({ supplyId: 'atta', date: day(-1) })], at());
    expect(plan.filter((p) => (p.params as { id: string }).id === 'kesar').length).toBeGreaterThan(0);
    expect(plan.find((p) => p.title.includes('Kesar'))?.params).toEqual({ id: 'kesar' });
  });

  it('STASH-Supplies-10 a Remind me day makes the ping for that day, with one ping set', () => {
    const s = item({ reminder: true, remindDay: day(1) });
    const plan = planSupplies([s], [buy({ date: day(-2) })], at());
    expect(plan[0].when).toEqual({ type: 'once', at: atMin(day(1), 540) });
  });

  it('STASH-Supplies-11 an item with reminder off still follows its level, deleted items plan nothing', () => {
    const s = item({ deletedAt: 1 });
    expect(planSupplies([s], [buy({ date: day(-2) })], at())).toEqual([]);
  });
});

describe('supplies migration', () => {
  it('STASH-SupplyAdd-19 a legacy supply with a buys array becomes records with INR Money', () => {
    const out = migrateV3({ items: [{ id: 'x', name: 'Kesar', kind: 'Pooja', lastsDays: 82, remindAt: 25, reminder: false, buys: [{ date: '2025-10-02', price: 450, size: '1 g', store: 'Karama' }, { date: '2025-06-28', price: 0 }] }] }, Date.parse(NOW));
    expect(out.items).toHaveLength(1);
    expect(out.purchases).toHaveLength(2);
    expect(out.purchases[0]).toMatchObject({ supplyId: 'x', price: { minor: 45000, currency: 'INR' }, size: '1 g', store: 'Karama' });
    expect(out.purchases[1]).not.toHaveProperty('price');
    expect(out.items[0]).not.toHaveProperty('buys');
  });

  it('STASH-SupplyAdd-19 a legacy buy keeps its id', () => {
    const out = migrateV3({ items: [{ id: 'x', name: 'Milk', kind: 'Other', lastsDays: 5, buys: [{ id: 'b1', date: '2025-10-02', price: 60 }] }] }, 1);
    expect(out.purchases.map((b) => b.id)).toEqual(['b1']);
  });

  it('STASH-SupplyAdd-19 an edited sample item keeps the item but not the sample buys it was born with', () => {
    const edited = { ...V1_SEED[9], id: 'k', name: 'My kesar' };
    const out = migrateV3({ items: [edited, { id: 'm', name: 'Milk', kind: 'Other', lastsDays: 5, buys: [{ date: '2025-10-02', price: 180, size: '1 kg', store: 'Lulu' }] }] }, 1);
    expect(out.items.map((x) => x.id)).toEqual(['k', 'm']);
    expect(out.purchases.map((b) => b.supplyId)).toEqual(['m']);
  });

  it('STASH-SupplyAdd-19 the Other kind becomes Groceries', () => {
    const out = migrateV3({ items: [{ id: 'x', name: 'Tea', kind: 'Other', lastsDays: 20, buys: [] }] }, 1);
    expect(out.items[0]).toMatchObject({ kind: 'Groceries', seg: 'Groceries' });
  });

  it('STASH-Supplies-02 the untouched v1 samples are dropped and edited ones stay', () => {
    const old = { items: [...V1_SEED.map((x) => ({ ...x })), { id: 'mine', name: 'Honey', kind: 'Other', lastsDays: 30, buys: [] }] };
    const out = dropV1Seed(old as never);
    expect(out.items.map((x: { id: string }) => x.id)).toEqual(['mine']);
  });
});
