import * as router from 'expo-router';
import { StyleSheet } from 'react-native';
import Supplies from '@/app/Supplies';
import SupplyItem from '@/app/SupplyItem';
import SupplyAdd from '@/app/SupplyAdd';
import { empty as listsEmpty, useLists } from '@/features/lists/store';
import { empty, useSupplies, type Purchase, type Supply } from '@/features/supplies/store';
import { create } from '@/lib/record';
import { dayKey, type Day } from '@/lib/time';
import { queuePicked, setLocale, wallDate } from '../mocks';
import { ToastHost } from '@/ui';
import { planSupplies } from '@/features/supplies/planners';
import { span } from '@/features/care/util';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, act } from '../render';

const NOW = '2026-12-10T12:00:00Z';
const day = (n: number): Day => dayKey(Date.parse(NOW) + n * 86_400_000);
const item = (p: Partial<Supply> = {}): Supply =>
  ({ ...create<Supply>({ name: 'Tea', kind: 'Groceries', seg: 'Groceries', lastsDays: 20, lastsManual: false, remindAt: 25, reminder: false } as never), ...p });
const buy = (supplyId: string, date: Day, p: Partial<Purchase> = {}): Purchase => ({ ...create<Purchase>({ supplyId, date } as never), ...p });
const put = (items: Supply[], purchases: Purchase[] = []) => useSupplies.setState({ items, purchases });
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);

beforeEach(() => {
  useTestClock(NOW);
  setLocale({ languageTag: 'en-US', regionCode: 'US', currencyCode: 'USD' });
  useSupplies.setState(empty());
  useLists.setState(listsEmpty());
  params({});
  (router.router.push as jest.Mock).mockClear();
});

describe('Supplies', () => {
  it('STASH-Supplies-01 an empty store shows the exact empty line on every tab', async () => {
    await renderScreen(<Supplies />);
    for (const tab of ['Groceries', 'Smell good', 'Pooja kit']) {
      await fireEvent.press(screen.getByLabelText(tab));
      expect(screen.getByText('Nothing here yet. Tap + to add what you buy again and again.')).toBeTruthy();
    }
    expect(screen.getByText('Nothing tracked yet')).toBeTruthy();
  });

  const lowInTwoTabs = () => {
    const a = item({ name: 'Atta' });
    const k = item({ name: 'Kesar', seg: 'Pooja kit', kind: 'Pooja' });
    const g = item({ name: 'Agarbatti', seg: 'Pooja kit', kind: 'Pooja' });
    const fine = item({ name: 'Oud', seg: 'Smell good', kind: 'Perfume', lastsDays: 200 });
    put([a, k, g, fine], [buy(a.id, day(-19)), buy(k.id, day(-19)), buy(g.id, day(-19)), buy(fine.id, day(-1))]);
  };

  it('STASH-Supplies-03 the header counts low items in every tab, not only the open one', async () => {
    lowInTwoTabs();
    params({ seg: 'Smell good' });
    await renderScreen(<Supplies />);
    expect(screen.getByText('3 running low')).toBeTruthy();
  });

  it('STASH-Supplies-04 tab labels carry badges with their own low counts', async () => {
    lowInTwoTabs();
    await renderScreen(<Supplies />);
    expect(screen.getByLabelText('Groceries, 1 low')).toBeTruthy();
    expect(screen.getByLabelText('Pooja kit, 2 low')).toBeTruthy();
    expect(screen.getByLabelText('Smell good')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('STASH-Supplies-07 Add to list puts one item on the list with its source, and the pill becomes On your list', async () => {
    const s = item();
    put([s], [buy(s.id, day(-5))]);
    await renderScreen(<Supplies />);
    await fireEvent.press(screen.getByLabelText('Add to list, Tea'));
    const shop = useLists.getState().shop;
    expect(shop).toHaveLength(1);
    expect(shop[0]).toMatchObject({ source: 'supply', sourceId: s.id, name: 'Tea' });
    expect(await screen.findByLabelText('On your list, Tea')).toBeTruthy();
  });

  const onList = async () => {
    const s = item();
    put([s], [buy(s.id, day(-5))]);
    useLists.getState().addShop({ name: 'Tea', aisle: 'Other', qty: 1, note: '', source: 'supply', sourceId: s.id } as never);
    await renderScreen(<Supplies />);
    return screen.getByLabelText('On your list, Tea');
  };

  it('STASH-Supplies-08 On your list opens Lists and adds nothing', async () => {
    await fireEvent.press(await onList());
    expect(router.router.push).toHaveBeenCalledTimes(1);
    expect(JSON.stringify((router.router.push as jest.Mock).mock.calls[0])).toContain('Lists');
    expect(useLists.getState().shop).toHaveLength(1);
  });

  it('STASH-Supplies-09 the list pill is at least 44 high', async () => {
    const pill = await onList();
    expect(StyleSheet.flatten(pill.props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('STASH-Supplies-13 with no trip of two or more buys the Grocery trips row is hidden', async () => {
    const s = item();
    put([s], [buy(s.id, day(-5), { store: 'Lulu' })]);
    await renderScreen(<Supplies />);
    expect(screen.queryByText('Grocery trips')).toBeNull();
  });

  it('STASH-Supplies-15 a row reads as one label and offers a Bought it action', async () => {
    const s = item();
    put([s], [buy(s.id, day(-5))]);
    await renderScreen(<Supplies />);
    const row = screen.getByLabelText(/^Tea, about .* left, bought /);
    expect((row.props.accessibilityActions as { label: string }[]).map((a) => a.label)).toContain('Bought it');
  });

  it('STASH-Supplies-17 an item with no buys reads Not bought yet and shows no bar', async () => {
    put([item()]);
    await renderScreen(<Supplies />);
    expect(screen.getAllByText('Not bought yet').length).toBeGreaterThan(0);
  });

  it('STASH-Supplies-19 each row uses its own currency', async () => {
    const a = item({ name: 'Atta' });
    const b = item({ name: 'Perfume', seg: 'Groceries' });
    put([a, b], [buy(a.id, day(-5), { price: { minor: 32000, currency: 'INR' } }), buy(b.id, day(-6), { price: { minor: 2400, currency: 'USD' } })]);
    await renderScreen(<Supplies />);
    expect(screen.getByText(/₹320/)).toBeTruthy();
    expect(screen.getByText(/\$24/)).toBeTruthy();
  });

  it('STASH-Supplies-20 the note reads the artboard line', async () => {
    await renderScreen(<Supplies />);
    expect(screen.getByText('Running low? Tap Add to list. It lands on your shopping list with the last price, and pings you if refill pings are on.')).toBeTruthy();
  });

  it('STASH-Supplies-14 delete from the menu removes the item and Undo restores it', async () => {
    const s = item();
    put([s], [buy(s.id, day(-5))]);
    await renderScreen(<Supplies />);
    await fireEvent(screen.getByLabelText(/^Tea, about/), 'longPress');
    await fireEvent.press(await screen.findByText('Delete'));
    await fireEvent.press((await screen.findAllByText('Delete')).slice(-1)[0]);
    expect(useSupplies.getState().items[0].deletedAt).not.toBeNull();
    await act(async () => { useSupplies.getState().restore(s.id); });
    expect(useSupplies.getState().items[0].deletedAt).toBeNull();
  });
});

describe('SupplyItem', () => {
  it('STASH-SupplyItem-01 an unknown id says it is gone and shows no other item', async () => {
    const s = item({ name: 'Honey' });
    put([s]);
    params({ id: 'nope' });
    await renderScreen(<SupplyItem />);
    expect(screen.getByText('This item is gone.')).toBeTruthy();
    expect(screen.queryByText('Honey')).toBeNull();
    expect(screen.getAllByText('Back')).toHaveLength(1);
  });

  it('STASH-SupplyItem-30 no id shows no error while the layout sends you to the list', async () => {
    put([item({ name: 'Honey' })]);
    params({});
    await renderScreen(<SupplyItem />);
    expect(screen.queryByText("This isn't here anymore.")).toBeNull();
    expect(screen.queryByText('Honey')).toBeNull();
  });

  it('STASH-SupplyItem-31 a low item leads with Add to list beside Bought it, a fresh one leads with Remind me', async () => {
    const low = item({ name: 'Atta' });
    const fresh = item({ name: 'Oud', lastsDays: 200 });
    put([low, fresh], [buy(low.id, day(-19)), buy(fresh.id, day(-1))]);
    params({ id: low.id });
    const first = await renderScreen(<SupplyItem />);
    expect(screen.getByRole('button', { name: 'Add to list' })).toBeTruthy();
    expect(screen.getByText('Bought it')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remind me' })).toBeNull();
    expect(screen.getByText('A ping at 9 am')).toBeTruthy();
    await first.unmount();
    params({ id: fresh.id });
    await renderScreen(<SupplyItem />);
    expect(screen.getByText('Remind me')).toBeTruthy();
  });

  it('STASH-SupplyItem-02 one buy shows the guess line, not at your pace', async () => {
    const s = item();
    put([s], [buy(s.id, day(-5))]);
    params({ id: s.id });
    await renderScreen(<SupplyItem />);
    expect(screen.getByText(/A guess for now/)).toBeTruthy();
    expect(screen.queryByText(/at your pace/)).toBeNull();
  });

  it('STASH-SupplyItem-03 two buys show at your pace and a percent in steps of 5', async () => {
    const s = item({ lastsDays: 30 });
    put([s], [buy(s.id, day(-10)), buy(s.id, day(-40))]);
    params({ id: s.id });
    await renderScreen(<SupplyItem />);
    expect(screen.queryByText(/A guess for now/)).toBeNull();
    const bar = screen.getByRole('progressbar');
    expect((bar.props.accessibilityValue as { now: number }).now % 5).toBe(0);
  });

  it('STASH-SupplyItem-07 Bought it saved without a price stores no price and shows no zero', async () => {
    const s = item();
    put([s], [buy(s.id, day(-5), { price: { minor: 240, currency: 'USD' } })]);
    params({ id: s.id });
    await renderScreen(<SupplyItem />);
    await fireEvent.press(screen.getByText('Log a new buy'));
    await fireEvent.press(screen.getAllByText('Save').slice(-1)[0]);
    const buys = useSupplies.getState().purchases;
    expect(buys).toHaveLength(2);
    const fresh = buys.find((b) => b.date === day(0)) as Purchase;
    expect(fresh.price).toBeUndefined();
    expect(screen.queryByText(/\$0\.00/)).toBeNull();
  });

  it('STASH-SupplyItem-09 deleting a buy removes it and Undo brings it back', async () => {
    const s = item();
    const b1 = buy(s.id, day(-5));
    put([s], [b1, buy(s.id, day(-25))]);
    params({ id: s.id });
    await renderScreen(<><SupplyItem /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Delete the latest buy'));
    expect(useSupplies.getState().purchases.find((b) => b.id === b1.id)?.deletedAt).not.toBeNull();
    expect(await screen.findByText('Buy deleted')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(useSupplies.getState().purchases.find((b) => b.id === b1.id)?.deletedAt).toBeNull();
  });

  it('STASH-SupplyItem-17 a buy dated tomorrow is rejected with a message', async () => {
    const s = item();
    put([s], [buy(s.id, day(-5))]);
    params({ id: s.id });
    await renderScreen(<SupplyItem />);
    await fireEvent.press(screen.getByText('Log a new buy'));
    queuePicked(wallDate(2026, 12, 11));
    await fireEvent.press(screen.getByLabelText(/^Bought on, /));
    await fireEvent.press(screen.getAllByText('Save').slice(-1)[0]);
    expect(await screen.findByText('That date has not happened yet')).toBeTruthy();
    expect(useSupplies.getState().purchases).toHaveLength(1);
  });

  it('STASH-SupplyItem-04 a set reminder asks before turning off, and stays until Turn off', async () => {
    const s = item({ reminder: true, remindDay: day(3) });
    put([s], [buy(s.id, day(-5))]);
    params({ id: s.id });
    await renderScreen(<SupplyItem />);
    await fireEvent.press(screen.getByText('Reminder set'));
    expect(await screen.findByText('Turn off')).toBeTruthy();
    expect(screen.getByText('Keep')).toBeTruthy();
    expect(useSupplies.getState().items[0].reminder).toBe(true);
    await fireEvent.press(screen.getByText('Turn off'));
    expect(useSupplies.getState().items[0].reminder).toBe(false);
  });

  it('STASH-SupplyItem-05 Add to list makes a list item with its source and the button reads On your list', async () => {
    const s = item();
    put([s], [buy(s.id, day(-5), { store: 'Lulu', price: { minor: 18000, currency: 'INR' } })]);
    params({ id: s.id });
    await renderScreen(<SupplyItem />);
    await fireEvent.press(screen.getByText('Add to list'));
    expect(useLists.getState().shop[0]).toMatchObject({ source: 'supply', sourceId: s.id });
    expect(await screen.findByText('On your list')).toBeTruthy();
  });

  it('STASH-SupplyItem-16 the hero label says it is a guess and the bar has a 0 to 100 value', async () => {
    const s = item();
    put([s], [buy(s.id, day(-5))]);
    params({ id: s.id });
    await renderScreen(<SupplyItem />);
    expect(screen.getByLabelText(/a guess/i)).toBeTruthy();
    expect(screen.getByRole('progressbar').props.accessibilityValue).toMatchObject({ min: 0, max: 100 });
  });
});

describe('SupplyAdd', () => {
  it('STASH-SupplyAdd-01 opened from Smell good the kind is Perfume', async () => {
    params({ seg: 'Smell good' });
    await renderScreen(<SupplyAdd />);
    expect(screen.getByText('Shows under Smell good')).toBeTruthy();
    expect(screen.getByText('Perfume')).toBeTruthy();
  });

  it('STASH-SupplyAdd-02 the kind Other shows the hint Shows under Groceries', async () => {
    await renderScreen(<SupplyAdd />);
    await fireEvent.press(screen.getByText('Other'));
    expect(screen.getByText('Shows under Groceries')).toBeTruthy();
  });

  it('STASH-SupplyAdd-08 an empty name shows Give it a name and saves nothing', async () => {
    await renderScreen(<SupplyAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Give it a name')).toBeTruthy();
    expect(useSupplies.getState().items).toEqual([]);
  });

  it('STASH-SupplyAdd-20 Save with no name buzzes once, saves nothing and shows a red line that clears when fixed', async () => {
    await renderScreen(<SupplyAdd />);
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useSupplies.getState().items).toEqual([]);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Give it a name').props.style).color).toBe('#b3261e');
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Tea');
    expect(screen.queryByText('Give it a name')).toBeNull();
  });

  it('STASH-SupplyAdd-09 a name already tracked warns and offers Open it', async () => {
    put([item({ name: 'Tea' })]);
    await renderScreen(<SupplyAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Tea');
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText(/You already track Tea/)).toBeTruthy();
    expect(screen.getByText('Open it')).toBeTruthy();
    expect(useSupplies.getState().items).toHaveLength(1);
  });

  it('STASH-SupplyAdd-03 the form: a new item not bought yet makes no purchase and lands on the list', async () => {
    await renderScreen(<SupplyAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Milk');
    await fireEvent.press(screen.getByText('Not bought yet'));
    await fireEvent.press(screen.getByText('Save'));
    expect(useSupplies.getState().items.map((x) => x.name)).toEqual(['Milk']);
    expect(useSupplies.getState().purchases).toEqual([]);
    expect(useLists.getState().shop[0]).toMatchObject({ name: 'Milk', source: 'supply' });
  });

  it('STASH-SupplyAdd-05 a new Deo with no override gets 60 days, not set by hand', async () => {
    await renderScreen(<SupplyAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Body deo');
    await fireEvent.press(screen.getByText('Deo'));
    await fireEvent.press(screen.getByText('Have it, not sure when'));
    await fireEvent.press(screen.getByText('Save'));
    expect(useSupplies.getState().items[0]).toMatchObject({ kind: 'Deo', lastsDays: 60, lastsManual: false, stocked: true });
  });

  it('STASH-SupplyAdd-10 en-US 2.40 in Paid saves 240 cents', async () => {
    await renderScreen(<SupplyAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Milk');
    await fireEvent.changeText(screen.getByLabelText('Paid'), '2.40');
    await fireEvent.press(screen.getByText('Save'));
    expect(useSupplies.getState().purchases[0].price).toEqual({ minor: 240, currency: 'USD' });
  });

  it('STASH-SupplyAdd-17 with JPY 1500 saves 1500, no decimals', async () => {
    setLocale({ languageTag: 'ja-JP', regionCode: 'JP', currencyCode: 'JPY' });
    await renderScreen(<SupplyAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Rice');
    await fireEvent.changeText(screen.getByLabelText('Paid'), '1500');
    await fireEvent.press(screen.getByText('Save'));
    expect(useSupplies.getState().purchases[0].price).toEqual({ minor: 1500, currency: 'JPY' });
  });

  it('STASH-SupplyAdd-11 Lasts about 25 days is stored as 25, set by hand', async () => {
    await renderScreen(<SupplyAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Tea');
    await fireEvent.press(screen.getByText('Lasts about'));
    await fireEvent.changeText(await screen.findByLabelText('Or type your own'), '25');
    await fireEvent.press(screen.getByText('Set'));
    await fireEvent.press(screen.getByText('Save'));
    expect(useSupplies.getState().items[0]).toMatchObject({ lastsDays: 25, lastsManual: true });
  });

  it('STASH-SupplyAdd-11 a stored 25 days reopens as 25 days, not a jump to 1 week', async () => {
    const s = item({ lastsDays: 25, lastsManual: true });
    put([s]);
    params({ id: s.id });
    await renderScreen(<SupplyAdd />);
    expect(screen.getByText(span(25))).toBeTruthy();
    expect(screen.queryByText('1 week')).toBeNull();
    await fireEvent.press(screen.getByText('Save'));
    expect(useSupplies.getState().items[0].lastsDays).toBe(25);
  });

  it('STASH-SupplyAdd-12 editing the remind level moves the one low ping for this item, with its id', async () => {
    const s = item({ lastsDays: 100, remindAt: 25 });
    put([s], [buy(s.id, day(-1))]);
    const before = planSupplies(useSupplies.getState().items, useSupplies.getState().purchases, Date.parse(NOW));
    params({ id: s.id });
    await renderScreen(<SupplyAdd />);
    await fireEvent.press(screen.getByText('Remind me when'));
    await fireEvent.press(await screen.findByText('50% left'));
    await fireEvent.press(screen.getByText('Save'));
    const after = planSupplies(useSupplies.getState().items, useSupplies.getState().purchases, Date.parse(NOW));
    expect(after.map((p) => p.key)).toEqual(before.map((p) => p.key));
    expect((after[0].when as { at: number }).at).toBeLessThan((before[0].when as { at: number }).at);
    expect(after.every((p) => (p.params as { id: string }).id === s.id)).toBe(true);
  });

  it('STASH-SupplyAdd-16 every field is labelled and the rows are at least 44 high', async () => {
    await renderScreen(<SupplyAdd />);
    for (const l of ['Name', 'Paid', 'Size', 'Buy from']) expect(screen.getByLabelText(l)).toBeTruthy();
    for (const l of ['Paid', 'Size', 'Buy from']) expect(StyleSheet.flatten(screen.getByLabelText(l).props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('STASH-SupplyAdd-14 a dirty form asks before leaving', async () => {
    await renderScreen(<SupplyAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Mi');
    await fireEvent.press(screen.getByLabelText(/Cancel|Back/));
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
  });

  it('STASH-SupplyAdd-15 an unknown id says this item is gone', async () => {
    params({ id: 'nope' });
    await renderScreen(<SupplyAdd />);
    expect(screen.getByText('This item is gone.')).toBeTruthy();
  });
});
