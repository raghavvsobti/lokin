import { Linking, PixelRatio } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';

import ListAdd from '@/app/ListAdd';
import Lists from '@/app/Lists';
import Packing from '@/app/Packing';
import { addToList } from '@/features/supplies/actions';
import { useSupplies } from '@/features/supplies/store';
import { useLists } from '@/features/lists/store';
import { useWardrobe } from '@/features/wardrobe/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';
import { pickerCalls, queueImages, queuePicked, wallDate } from '../mocks';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true), getStringAsync: jest.fn(async () => '') }));

const params = (p: Record<string, string>) => (useLocalSearchParams as jest.Mock).mockReturnValue(p);
const shop = (name: string, aisle = 'Dairy') => useLists.getState().addShop({ name, aisle, qty: 1, note: '' });
const noClip = () => {
  const texts = screen.queryAllByText(/./);
  expect(texts.length).toBeGreaterThan(0);
  for (const t of texts) {
    expect(t.props.numberOfLines).toBeUndefined();
    expect(t.props.ellipsizeMode).toBeUndefined();
  }
};

beforeEach(() => {
  useTestClock('2026-12-10T12:00:00');
  registry.resetAll();
  params({});
  (router.push as jest.Mock).mockClear();
  (router.back as jest.Mock).mockClear();
});
afterEach(() => jest.restoreAllMocks());

describe('Lists, bought from a supply (STASH S1)', () => {
  const supply = () => {
    const id = useSupplies.getState().add({ name: 'Toor dal', kind: 'Groceries' });
    useSupplies.getState().addPurchase(id, { date: '2026-11-20', size: '1 kg', store: 'Lulu', price: { minor: 320, currency: 'USD' } });
    addToList(id);
    return id;
  };

  it('Lists S1 case 01 ticking a supply item offers Bought Toor dal? with Log it, and Log it logs a buy', async () => {
    const id = supply();
    await renderScreen(<><Lists /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Toor dal, Other, 1'));
    expect(screen.getByText('Bought Toor dal?')).toBeTruthy();
    expect(useSupplies.getState().purchases).toHaveLength(1);
    await fireEvent.press(screen.getByText('Log it'));
    const buys = useSupplies.getState().purchases.filter((p) => p.supplyId === id);
    expect(buys).toHaveLength(2);
    expect(buys.find((p) => p.date === '2026-12-10')).toMatchObject({ size: '1 kg', store: 'Lulu' });
    expect(buys.find((p) => p.date === '2026-12-10')!.price).toBeUndefined();
  });

  it('Lists S1 case 02 ignoring the snackbar leaves the item ticked and the supply unchanged', async () => {
    supply();
    await renderScreen(<><Lists /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Toor dal, Other, 1'));
    await act(async () => { jest.advanceTimersByTime(11_000); });
    expect(screen.queryByText('Log it')).toBeNull();
    expect(useSupplies.getState().purchases).toHaveLength(1);
    expect(useLists.getState().shop[0].done).toBe(true);
  });

  it('Lists S1 case 03 a plain item gets no snackbar, and unticking a supply item gets none', async () => {
    shop('Milk');
    const id = supply();
    await renderScreen(<><Lists /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Milk, Dairy, 1'));
    expect(screen.queryByText('Log it')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Toor dal, Other, 1'));
    await act(async () => { jest.advanceTimersByTime(11_000); });
    await fireEvent.press(screen.getByLabelText('Toor dal, Other, 1'));
    expect(screen.queryByText('Log it')).toBeNull();
    expect(useSupplies.getState().purchases.filter((p) => p.supplyId === id)).toHaveLength(1);
  });

  it('Lists S1 case 04 a supply that was deleted gets no snackbar', async () => {
    const id = supply();
    useSupplies.getState().remove(id);
    await renderScreen(<><Lists /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Toor dal, Other, 1'));
    expect(screen.queryByText('Log it')).toBeNull();
  });
});

describe('Lists', () => {
  it('DRIP-Lists-02 with every item ticked the note says All bought', async () => {
    useLists.getState().toggleShop(shop('Milk'));
    await renderScreen(<Lists />);
    expect(screen.getByText('All bought. Tap + for round two.')).toBeTruthy();
  });

  it('DRIP-Lists-04 ticking the only item moves it to Bought', async () => {
    shop('Milk');
    await renderScreen(<Lists />);
    expect(screen.queryByText('Bought')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Milk, Dairy, 1'));
    expect(screen.getByText('Bought')).toBeTruthy();
    expect(useLists.getState().shop[0].done).toBe(true);
  });

  it('DRIP-Lists-06 Undo after Clear bought brings both items back ticked', async () => {
    const [a, b] = [shop('Milk'), shop('Eggs')];
    useLists.getState().toggleShop(a);
    useLists.getState().toggleShop(b);
    await renderScreen(<><Lists /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Clear bought'));
    expect(screen.queryByText('Milk')).toBeNull();
    await fireEvent.press(screen.getByText('Undo'));
    expect(screen.getByText('Milk')).toBeTruthy();
    expect(screen.getByText('Eggs')).toBeTruthy();
    expect(useLists.getState().shop.every((i) => i.done && i.deletedAt === null)).toBe(true);
  });

  it('DRIP-Lists-07 Delete on a row hides the item and offers Undo', async () => {
    shop('Milk');
    await renderScreen(<><Lists /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Delete Milk'));
    expect(screen.queryByLabelText('Milk, Dairy, 1')).toBeNull();
    expect(useLists.getState().shop[0].deletedAt).not.toBeNull();
    await fireEvent.press(screen.getByText('Undo'));
    expect(useLists.getState().shop[0].deletedAt).toBeNull();
  });

  it('DRIP-Lists-12 tapping a wish row opens Edit and moves nothing', async () => {
    const id = useLists.getState().addWish({ name: 'Lamp', link: '', priority: 'Medium', note: '' });
    useLists.getState().setSeg('Wishlist');
    await renderScreen(<Lists />);
    await fireEvent.press(screen.getByLabelText('Lamp'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/ListAdd', params: { item: id, kind: 'wish' } });
    expect(useLists.getState().wish).toHaveLength(1);
    expect(useLists.getState().shop).toHaveLength(0);
  });

  it('DRIP-Lists-14 the Link button opens the wish link', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    useLists.getState().addWish({ name: 'Lamp', link: 'https://shop.example/lamp', priority: 'Medium', note: '' });
    useLists.getState().setSeg('Wishlist');
    await renderScreen(<Lists />);
    await fireEvent.press(screen.getByLabelText('Link'));
    expect(open).toHaveBeenCalledWith('https://shop.example/lamp');
  });

  it('DRIP-Lists-20 at font scale 2 no row is clipped', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    shop('A very long item name that keeps going and going and going on and on');
    shop('Eggs');
    await renderScreen(<Lists />);
    noClip();
  });
});

describe('ListAdd', () => {
  it('DRIP-ListAdd-02 Milk on Shopping is added and the screen goes back to Lists', async () => {
    await renderScreen(<ListAdd />);
    await fireEvent.changeText(screen.getByLabelText('Item'), 'Milk');
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    expect(useLists.getState().shop.map((i) => i.name)).toEqual(['Milk']);
    expect(useLists.getState().seg).toBe('Shopping');
    expect(router.back).toHaveBeenCalled();
  });

  it('DRIP-ListAdd-10 Paste takes only the first line of a multi-line clipboard', async () => {
    (Clipboard.getStringAsync as jest.Mock).mockResolvedValueOnce('https://first.example\nsecond line');
    await renderScreen(<ListAdd />);
    await fireEvent.press(screen.getByText('Wishlist'));
    await fireEvent.press(screen.getByLabelText('Paste'));
    await act(async () => {});
    expect(screen.getByLabelText('Link address').props.value).toBe('https://first.example');
  });

  it('DRIP-ListAdd-12 Cancel with typed text asks Discard this item?', async () => {
    await renderScreen(<ListAdd />);
    await fireEvent.changeText(screen.getByLabelText('Item'), 'Mil');
    await fireEvent.press(screen.getByText('Cancel'));
    expect(screen.getByText('Discard this item?')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('DRIP-ListAdd-13 Remove in the photo sheet clears the photo', async () => {
    queueImages({ canceled: false, assets: [{ uri: 'file:///cache/a.jpg', width: 800, height: 600, fileSize: 1000, fileName: 'a.jpg' }] });
    await renderScreen(<ListAdd />);
    await fireEvent.press(screen.getByLabelText('Photo, Add'));
    await fireEvent.press(screen.getByText('Choose photo'));
    await act(async () => {});
    expect(screen.getByLabelText('Photo, Added')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Photo, Added'));
    await fireEvent.press(screen.getByText('Remove'));
    expect(screen.getByLabelText('Photo, Add')).toBeTruthy();
    expect(screen.queryByLabelText('Photo, Added')).toBeNull();
  });

  it('DRIP-ListAdd-14 a 200 character name is kept whole', async () => {
    await renderScreen(<ListAdd />);
    expect(screen.getByLabelText('Item').props.maxLength).toBeUndefined();
    await fireEvent.changeText(screen.getByLabelText('Item'), 'x'.repeat(200));
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    expect(useLists.getState().shop[0].name).toHaveLength(200);
  });

  it('DRIP-ListAdd-15 pressing Save twice quickly adds one item', async () => {
    await renderScreen(<ListAdd />);
    await fireEvent.changeText(screen.getByLabelText('Item'), 'Milk');
    await fireEvent.press(screen.getByLabelText('Save'));
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    expect(useLists.getState().shop).toHaveLength(1);
  });

  it('DRIP-ListAdd-18 Save with no name buzzes once, saves nothing and shows a red line that clears when fixed', async () => {
    await renderScreen(<ListAdd />);
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(useLists.getState().shop).toHaveLength(0);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Name it first.').props.style).color).toBe('#b3261e');
    await fireEvent.changeText(screen.getByLabelText('Item'), 'Milk');
    expect(screen.queryByText('Name it first.')).toBeNull();
  });

  it('DRIP-ListAdd-16 the Save error is an alert the screen reader announces', async () => {
    await renderScreen(<ListAdd />);
    await fireEvent.press(screen.getByLabelText('Save'));
    const err = screen.getByText('Name it first.');
    expect(err.props.accessibilityRole).toBe('alert');
    expect(err.props.accessibilityLiveRegion).toBe('polite');
  });
});

describe('Packing', () => {
  const trip = (place = 'Goa', from = '2026-12-20', to = '2026-12-22', items: { name: string; sub?: string }[] = [{ name: 'Hat' }]) =>
    useLists.getState().addTrip({ place, from, to, items });

  it('DRIP-Packing-02 a return date before leaving says Back is before you leave.', async () => {
    await renderScreen(<Packing />);
    await fireEvent.press(screen.getByText('New trip'));
    await fireEvent.changeText(screen.getByLabelText('Place'), 'Goa');
    queuePicked(wallDate(2026, 12, 12));
    await fireEvent.press(screen.getByLabelText(/^Back, /));
    expect(pickerCalls()).toHaveLength(1);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Back is before you leave.')).toBeTruthy();
    expect(useLists.getState().trips).toHaveLength(0);
  });

  it('DRIP-Packing-05 unticking a suggestion before Save leaves it off the trip', async () => {
    await renderScreen(<Packing />);
    await fireEvent.press(screen.getByText('New trip'));
    await fireEvent.changeText(screen.getByLabelText('Place'), 'Goa');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Charger' }));
    await fireEvent.press(screen.getByText('Save'));
    const names = useLists.getState().trips[0].items.map((i) => i.name);
    expect(names).not.toContain('Charger');
    expect(names).toContain('Shoes');
  });

  it('DRIP-Packing-07 tapping an item row ticks it and the tick is stored', async () => {
    trip('Goa', '2026-12-20', '2026-12-22', [{ name: 'Hat' }, { name: 'Shoes' }]);
    const { unmount } = await renderScreen(<Packing />);
    await fireEvent.press(screen.getByLabelText('Hat, not packed'));
    expect(useLists.getState().trips[0].items[0].done).toBe(true);
    await unmount();
    await renderScreen(<Packing />);
    expect(screen.getByLabelText('Hat, packed').props.accessibilityState.checked).toBe(true);
  });

  it('DRIP-Packing-30 From your drip adds the picked pieces by name, marks the wash and leaves out what is already listed', async () => {
    useWardrobe.setState({ items: [], fits: [], wears: [], draft: [] } as never);
    const tee = useWardrobe.getState().add({ name: 'White tee', cat: 'Shirt', color: '#ffffff', size: 'M', count: 1, season: 'All year', brand: '', photos: [] });
    useWardrobe.getState().add({ name: 'Blue jeans', cat: 'Jeans', color: '#51688a', size: '32', count: 1, season: 'All year', brand: '', photos: [] });
    useWardrobe.getState().setWash(tee, '2026-12-14');
    trip('Goa', '2026-12-20', '2026-12-22', [{ name: 'Hat' }]);
    await renderScreen(<Packing />);
    await fireEvent.press(screen.getByText('From your drip'));
    expect(screen.getByText('Pick what you are taking')).toBeTruthy();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'White tee, in the wash' }));
    await fireEvent.press(screen.getByText('Add 1'));
    const items = useLists.getState().trips[0].items;
    expect(items.map((i) => i.name)).toEqual(['Hat', 'White tee']);
    expect(items[1]).toMatchObject({ source: 'wardrobe', sub: 'In the wash', refIds: [tee] });
    await fireEvent.press(screen.getByText('From your drip'));
    expect(screen.queryByRole('checkbox', { name: 'White tee, in the wash' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Blue jeans' })).toBeTruthy();
  });

  it('DRIP-Packing-12 with templates saved, New trip offers Start from a template', async () => {
    const id = trip('Goa', '2026-12-20', '2026-12-22', [{ name: 'Hat' }]);
    useLists.getState().saveTemplate(id);
    await renderScreen(<Packing />);
    await fireEvent.press(screen.getByText('New trip'));
    expect(screen.getByText('Start from a template')).toBeTruthy();
    expect(screen.getByLabelText('Goa')).toBeTruthy();
  });

  it('DRIP-Packing-16 the header sub opens a sheet listing every trip, past ones marked', async () => {
    trip('Goa', '2026-12-20', '2026-12-22');
    trip('Rome', '2027-01-05', '2027-01-08');
    trip('Paris', '2026-11-01', '2026-11-03');
    await renderScreen(<Packing />);
    await fireEvent.press(screen.getByLabelText(/Choose a trip$/));
    expect(screen.getByText('Trips')).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByLabelText(/^Paris, past trip, /)).toBeTruthy();
    expect(screen.getByLabelText(/^Goa, [A-Z]/)).toBeTruthy();
  });

  it('DRIP-Packing-22 an item row reads name, sub and state', async () => {
    trip('Goa', '2026-12-20', '2026-12-22', [{ name: 'Vitamin D', sub: 'From your medicine cabinet' }]);
    await renderScreen(<Packing />);
    expect(screen.getByLabelText('Vitamin D, From your medicine cabinet, not packed')).toBeTruthy();
  });
});
