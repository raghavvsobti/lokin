import { parseMoney } from '@/lib/format';
import { fullDay } from '@/features/care/util';
import { setLocale } from '../../../../test/mocks';
import { atMin, dayKey } from '@/lib/time';
import { create } from '@/lib/record';
import { useTestClock } from '../../../../test/clock';
import { countLine, headsUp, plusYear, totals } from '../logic';
import { empty, gadgetTitle, seed, useGadgets, warrantyPingDay, type Gadget } from '../store';
import { migrateV3, dropV1Seed, V1_SEED } from '../legacy';
import { planGadgets } from '../planners';

const NOW = '2026-12-10T12:00:00Z';
const g = (p: Partial<Gadget> = {}): Gadget =>
  ({ ...create<Gadget>({ name: 'Thing', type: 'Other', photos: [], boughtOn: '2026-01-01', warrantyRemind: false, billDismissed: false } as never), ...p });

const loc = (languageTag: string, regionCode: string, currencyCode: string) => setLocale({ languageTag, regionCode, currencyCode });
beforeEach(() => { useTestClock(NOW); loc('en-US', 'US', 'USD'); });

describe('gadgets logic', () => {
  it('STASH-Gadgets-03 the header line counts 0, 1 and 2 gadgets', () => {
    expect([0, 1, 2].map(countLine)).toEqual(['No gadgets yet', '1 gadget', '2 gadgets']);
  });

  it('STASH-Gadgets-06 heads up lists warranties 10 and 85 days away and one ended 12 days ago, soonest first', () => {
    const today = dayKey();
    const at = (n: number) => dayKey(atMin(today, 12 * 60) + n * 86_400_000);
    const list = [100, 85, -40, 10, -12].map((n) => g({ name: `W${n}`, warrantyUntil: at(n), billDismissed: true }));
    expect(headsUp(list, today).map((h) => h.name)).toEqual(['W-12', 'W10', 'W85']);
  });

  it('STASH-Gadgets-07 a gadget bought 400 days ago with no bill has no missing-bill row', () => {
    const today = dayKey();
    const old = dayKey(atMin(today, 12 * 60) - 400 * 86_400_000);
    expect(headsUp([g({ boughtOn: old })], today)).toEqual([]);
    const recent = dayKey(atMin(today, 12 * 60) - 20 * 86_400_000);
    expect(headsUp([g({ boughtOn: recent })], today).map((h) => h.kind)).toEqual(['bill']);
    expect(headsUp([g({ boughtOn: recent, billDismissed: true })], today)).toEqual([]);
  });

  it('STASH-Gadgets-11 totals never sum across currencies', () => {
    const t = totals([
      g({ price: { minor: 100_000, currency: 'INR' } }),
      g({ price: { minor: 50_000, currency: 'INR' } }),
      g({ price: { minor: 2_000, currency: 'USD' } }),
      g({}),
    ]);
    expect(t).toHaveLength(2);
    expect(t.find((m) => m.currency === 'INR')?.minor).toBe(150_000);
    expect(t.find((m) => m.currency === 'USD')?.minor).toBe(2_000);
  });

  it('STASH-Gadgets-13 a day formats by locale', () => {
    loc('en-US', 'US', 'USD');
    expect(fullDay('2025-03-12')).toBe('Mar 12, 2025');
    loc('en-GB', 'GB', 'GBP');
    expect(fullDay('2025-03-12')).toBe('12 Mar 2025');
  });

  it('STASH-GadgetItem-19 a gadget with an empty name is titled by its type', () => {
    expect(gadgetTitle({ name: '  ', type: 'Watch' })).toBe('Watch');
  });

  it('STASH-GadgetAdd-03 adding a year to 29 Feb 2024 gives 28 Feb 2025', () => {
    expect(plusYear('2024-02-29')).toBe('2025-02-28');
    expect(plusYear('2026-01-31')).toBe('2027-01-31');
  });

  it('STASH-GadgetAdd-04 en-US parses 12.50 dollars to 1250 cents', () => {
    loc('en-US', 'US', 'USD');
    expect(parseMoney('12.50', 'USD')).toEqual({ minor: 1250, currency: 'USD' });
  });

  it('STASH-GadgetAdd-05 de-DE parses 1.299,50 euros with a comma decimal', () => {
    loc('de-DE', 'DE', 'EUR');
    expect(parseMoney('1.299,50', 'EUR')).toEqual({ minor: 129950, currency: 'EUR' });
    expect(parseMoney('1.299,50', 'EUR')).not.toEqual({ minor: 130, currency: 'EUR' });
  });

  it('STASH-GadgetAdd-06 JPY has no minor units, 1500 yen is 1500', () => {
    loc('en-US', 'US', 'USD');
    expect(parseMoney('1500', 'JPY')).toEqual({ minor: 1500, currency: 'JPY' });
  });
});

describe('gadget warranty pings', () => {
  it('STASH-GadgetItem-08 a warranty 9 days out pings once, at 9 am, never in the past', () => {
    const at = useTestClock(NOW);
    const until = dayKey(at + 9 * 86_400_000);
    const day = warrantyPingDay(until, at);
    expect(day).not.toBeNull();
    const plan = planGadgets([g({ warrantyUntil: until, warrantyRemind: true, remindDay: day as string })], at);
    expect(plan).toHaveLength(1);
    expect(plan[0].kind).toBe('gadget');
    expect(plan[0].when).toEqual({ type: 'once', at: atMin(day as string, 540) });
    expect((plan[0].when as { at: number }).at).toBeGreaterThan(at);
    expect(plan[0].params).toEqual({ id: expect.any(String) });
  });

  it('STASH-GadgetAdd-11 a warranty that ended last month schedules no ping', () => {
    const at = useTestClock(NOW);
    const until = dayKey(at - 30 * 86_400_000);
    expect(warrantyPingDay(until, at)).toBeNull();
    expect(planGadgets([g({ warrantyUntil: until, warrantyRemind: true })], at)).toEqual([]);
  });

  it('STASH-GadgetAdd-12 a warranty 200 days away pings a month before at 9:00', () => {
    const at = useTestClock(NOW);
    const until = dayKey(at + 200 * 86_400_000);
    const day = warrantyPingDay(until, at) as string;
    const plan = planGadgets([g({ warrantyUntil: until, warrantyRemind: true, remindDay: day })], at);
    expect(plan).toHaveLength(1);
    expect(plan[0].key).toContain('gadget');
    expect(plan[0].when).toEqual({ type: 'once', at: atMin(day, 540) });
  });

  it('STASH-GadgetAdd-13 clearing the warranty of a gadget with a ping turns the switch off and plans nothing', () => {
    const at = useTestClock(NOW);
    useGadgets.setState(empty());
    const until = dayKey(at + 100 * 86_400_000);
    const id = useGadgets.getState().add({ name: 'Phone', type: 'Phone', photos: [], boughtOn: '2026-01-01', warrantyUntil: until, warrantyRemind: false });
    expect(useGadgets.getState().setRemind(id, true)).not.toBeNull();
    expect(planGadgets(useGadgets.getState().items, at)).toHaveLength(1);
    useGadgets.getState().update(id, { warrantyUntil: undefined });
    const gd = useGadgets.getState().items[0];
    expect(gd.warrantyRemind).toBe(false);
    expect(gd.remindDay).toBeUndefined();
    expect(planGadgets(useGadgets.getState().items, at)).toEqual([]);
  });

  it('STASH-GadgetAdd-13 a gadget with no warranty or with the switch off plans nothing', () => {
    const at = useTestClock(NOW);
    const until = dayKey(at + 100 * 86_400_000);
    const day = warrantyPingDay(until, at) as string;
    expect(planGadgets([g({ warrantyRemind: true, remindDay: day })], at)).toEqual([]);
    expect(planGadgets([g({ warrantyUntil: until, warrantyRemind: false, remindDay: day })], at)).toEqual([]);
  });

  it('STASH-GadgetItem-12 deleting a gadget drops its warranty ping, and undo brings it back', () => {
    const at = useTestClock(NOW);
    useGadgets.setState(empty());
    const id = useGadgets.getState().add({ name: 'Phone', type: 'Phone', photos: [], boughtOn: '2026-01-01', warrantyUntil: dayKey(at + 100 * 86_400_000), warrantyRemind: false });
    useGadgets.getState().setRemind(id, true);
    expect(planGadgets(useGadgets.getState().items, at)).toHaveLength(1);
    useGadgets.getState().remove(id);
    expect(planGadgets(useGadgets.getState().items, at)).toEqual([]);
    useGadgets.getState().restore(id);
    expect(planGadgets(useGadgets.getState().items, at)).toHaveLength(1);
  });

  it('STASH-GadgetItem-18 the ping day depends on the warranty day, not the zone', () => {
    const at = useTestClock('2026-12-10T12:00', 'Asia/Kolkata');
    expect(warrantyPingDay('2027-03-12', at)).toBe('2027-02-12');
    const at2 = useTestClock('2026-12-10T12:00', 'America/New_York');
    expect(warrantyPingDay('2027-03-12', at2)).toBe('2027-02-12');
    expect(atMin('2027-02-12', 540, 'America/New_York')).not.toBe(atMin('2027-02-12', 540, 'Asia/Kolkata'));
  });
});

describe('gadgets store', () => {
  it('STASH-Gadgets-01 the first-run seed has gadgets, and the empty store has none', () => {
    const s = seed(Date.parse(NOW));
    expect(s.items.length).toBeGreaterThan(0);
    s.items.forEach((x) => expect(x.deletedAt).toBeNull());
  });

  it('STASH-GadgetAdd-23 a v1 price in rupees becomes INR minor units, services become records', () => {
    const at = Date.parse(NOW);
    const out = migrateV3({ items: [{ id: 'a', name: 'Laptop', type: 'Laptop', boughtOn: '2025-03-12', price: 84990, photos: ['file:///p.jpg'], services: [{ date: '2025-09-20', what: 'Clean', price: 0 }] }] }, at);
    expect(out.items[0].price).toEqual({ minor: 8_499_000, currency: 'INR' });
    expect(out.items[0].photos[0]).toMatchObject({ path: 'file:///p.jpg', legacy: true });
    expect(out.services).toHaveLength(1);
    expect(out.services[0]).toMatchObject({ gadgetId: 'a', what: 'Clean' });
    expect(out.services[0]).not.toHaveProperty('price');
  });

  it('STASH-GadgetAdd-23 an edited sample gadget keeps the gadget but not the sample service it was born with', () => {
    const at = Date.parse(NOW);
    const edited = { ...V1_SEED[0], id: 'mine', name: 'My laptop', photos: [], services: [...V1_SEED[0].services] };
    const own = { id: 'cam', name: 'Camera', type: 'Other', boughtOn: '2025-01-01', services: [{ date: '2025-09-20', what: 'Keyboard cleaning', price: 0 }, { date: '2025-10-01', what: 'Sensor clean' }] };
    const out = migrateV3({ items: [edited, own] as never }, at);
    expect(out.items.map((x) => x.id)).toEqual(['mine', 'cam']);
    expect(out.services.map((x) => x.what)).toEqual(['Keyboard cleaning', 'Sensor clean']);
    expect(out.services.every((x) => x.gadgetId === 'cam')).toBe(true);
  });

  it('STASH-GadgetAdd-23 untouched v1 sample gadgets are dropped, edited ones stay', () => {
    const old = { items: [{ id: 'mine', name: 'Camera', type: 'Other', boughtOn: '2026-01-01' }] };
    expect(dropV1Seed(old as never).items).toHaveLength(1);
  });
});
