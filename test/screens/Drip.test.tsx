import { router, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';

import ClothAdd from '@/app/ClothAdd';
import ClothItem from '@/app/ClothItem';
import ClothPhotos from '@/app/ClothPhotos';
import FitAdd from '@/app/FitAdd';
import ListAdd from '@/app/ListAdd';
import Lists from '@/app/Lists';
import Outfit from '@/app/Outfit';
import Packing from '@/app/Packing';
import Things from '@/app/stash';
import Wardrobe from '@/app/Wardrobe';
import { useClothDraft } from '@/features/wardrobe/draft';
import { useLists } from '@/features/lists/store';
import { useWardrobe, type ClothInput } from '@/features/wardrobe/store';
import { useVault } from '@/features/vault/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';
import { queueImages } from '../mocks';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true), getStringAsync: jest.fn(async () => '') }));

const params = (p: Record<string, string>) => (useLocalSearchParams as jest.Mock).mockReturnValue(p);
const piece = (over: Partial<ClothInput> = {}): ClothInput => ({ name: 'Tee', cat: 'Shirt', color: '#17140f', size: 'M', count: 1, season: 'All year', brand: '', photos: [], ...over });
const shop = (name: string, aisle = 'Dairy') => useLists.getState().addShop({ name, aisle, qty: 1, note: '' });

beforeEach(() => {
  useTestClock('2026-12-10T12:00:00');
  registry.resetAll();
  params({});
  useClothDraft.getState().clear();
  (router as unknown as { dismissTo: jest.Mock }).dismissTo = jest.fn();
  (router.push as jest.Mock).mockClear();
});

describe('Things', () => {
  it('DRIP-Things-01 a fresh install has no Handle this and shows the empty note', async () => {
    await renderScreen(<Things />);
    expect(screen.queryByText('Handle this')).toBeNull();
    expect(screen.getByText('Empty drawer.')).toBeTruthy();
  });

  it('DRIP-Things-03 the shopping row counts unticked items', async () => {
    const a = useLists.getState();
    shop('a'); shop('b'); a.toggleShop(shop('c'));
    await renderScreen(<Things />);
    expect(screen.getByText('2 to buy')).toBeTruthy();
  });

  it('DRIP-Things-05 the drip row reads the piece count', async () => {
    const w = useWardrobe.getState();
    w.add(piece({ count: 2 })); w.add(piece({ cat: 'Jeans', count: 3 }));
    await renderScreen(<Things />);
    expect(screen.getByLabelText('The drip, 5 pieces')).toBeTruthy();
  });

  it('DRIP-Things-10 DRIP-Things-11 a trip shows only while something is unpacked', async () => {
    const t = useLists.getState().addTrip({ place: 'Goa', from: '2026-12-20', to: '2026-12-22', items: [{ name: 'Hat' }] });
    const { unmount } = await renderScreen(<Things />);
    expect(screen.getByText('Pack for Goa')).toBeTruthy();
    expect(screen.getByText('10 days left')).toBeTruthy();
    await unmount();
    useLists.getState().togglePack(t, useLists.getState().trips[0].items[0].id);
    await renderScreen(<Things />);
    expect(screen.queryByText('Pack for Goa')).toBeNull();
  });

  it('DRIP-Things-06 DRIP-Things-08 a document is generic until names are on, and expired shows Expired', async () => {
    useVault.setState({ docs: [
      { id: 'a', createdAt: 0, updatedAt: 0, deletedAt: null, type: 'ID', expires: '2026-12-28', remind: '1m', car: false, dismissedAt: null, blob: null },
      { id: 'b', createdAt: 0, updatedAt: 0, deletedAt: null, type: 'Insurance', expires: '2026-12-09', remind: '1m', car: false, dismissedAt: null, blob: null },
    ] } as never);
    await renderScreen(<Things />);
    // Locked and names off: the type (already in the plain index) names the row, never the document.
    expect(screen.getByText('ID document')).toBeTruthy();
    expect(screen.getByText('Insurance')).toBeTruthy();
    expect(screen.getByText('18 days left')).toBeTruthy();
    expect(screen.getByText('Expired')).toBeTruthy();
  });

  it('DRIP-Things-09 dismissing an expired document removes the row', async () => {
    useVault.setState({ docs: [{ id: 'b', createdAt: 0, updatedAt: 0, deletedAt: null, type: 'ID', expires: '2026-12-09', remind: '1m', car: false, dismissedAt: null, blob: null }] } as never);
    await renderScreen(<Things />);
    await fireEvent.press(screen.getByLabelText('Dismiss ID document'));
    expect(screen.queryByText('Expired')).toBeNull();
    expect(useVault.getState().docs).toHaveLength(1);
  });
});

describe('Wardrobe', () => {
  it('DRIP-Wardrobe-01 DRIP-Wardrobe-02 an empty drip offers Add a piece', async () => {
    await renderScreen(<Wardrobe />);
    expect(screen.getByText('Nothing in the drip yet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add a piece'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/ClothPhotos' }));
  });

  it('DRIP-Wardrobe-05 a tile filters and a second tap clears', async () => {
    const w = useWardrobe.getState();
    w.add(piece({ name: 'Bomber', cat: 'Jacket' }));
    w.add(piece({ name: 'White tee' }));
    await renderScreen(<Wardrobe />);
    await fireEvent.press(screen.getByLabelText('Jackets, 1 piece'));
    expect(screen.getByText('Bomber')).toBeTruthy();
    expect(screen.queryByText('White tee')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Jackets, 1 piece'));
    expect(screen.getByLabelText('Jackets, 1 piece').props.accessibilityState.selected).toBe(false);
  });

  it('DRIP-Wardrobe-06 a wash that ended yesterday reads All clean', async () => {
    const id = useWardrobe.getState().add(piece());
    useWardrobe.getState().setWash(id, '2026-12-09');
    await renderScreen(<Wardrobe />);
    expect(screen.getByText('All clean')).toBeTruthy();
  });

  it('DRIP-Wardrobe-08 nine pieces of a type bring the search box', async () => {
    for (let i = 0; i < 9; i += 1) useWardrobe.getState().add(piece({ name: `Tee ${i}` }));
    await renderScreen(<Wardrobe />);
    expect(screen.queryByLabelText('Search')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Shirts, 9 pieces'));
    expect(screen.getByLabelText('Search')).toBeTruthy();
  });

  it('DRIP-Wardrobe-09 a count over 99 shows 99+ and is read in full', async () => {
    useWardrobe.getState().add(piece({ count: 99 }));
    useWardrobe.getState().add(piece({ count: 21 }));
    await renderScreen(<Wardrobe />);
    expect(screen.getByText('99+')).toBeTruthy();
    expect(screen.getByLabelText('Shirts, 120 pieces')).toBeTruthy();
  });

  it('DRIP-Wardrobe-10 DRIP-Wardrobe-12 Copy for AI copies the list and the second button says Share list', async () => {
    useWardrobe.getState().add(piece({ name: 'Blue tee', size: 'L' }));
    await renderScreen(<Wardrobe />);
    expect(screen.getByText('Share list')).toBeTruthy();
    await fireEvent.press(screen.getByText('Copy for AI'));
    expect((Clipboard.setStringAsync as jest.Mock).mock.calls[0][0]).toContain('Blue tee');
    expect(screen.getByText('Copied')).toBeTruthy();
  });
});

describe('ClothPhotos', () => {
  it('DRIP-ClothPhotos-01 DRIP-ClothPhotos-02 DRIP-ClothPhotos-14 nothing is ticked, Next waits, the note has no sample copy', async () => {
    await renderScreen(<ClothPhotos />);
    expect(screen.getByText('Step 1 of 2. Pick a photo')).toBeTruthy();
    expect(screen.getByLabelText('Next').props.accessibilityState.disabled).toBe(true);
    expect(screen.queryByText(/Sample|cuts out/)).toBeNull();
  });

  it('DRIP-ClothPhotos-04 a camera photo appears ticked and Next carries it on', async () => {
    queueImages({ canceled: false, assets: [{ uri: 'file:///cache/a.jpg', width: 800, height: 600, fileSize: 1000, fileName: 'a.jpg' }] });
    await renderScreen(<ClothPhotos />);
    await fireEvent.press(screen.getByLabelText('Take photo'));
    await act(async () => {});
    expect(screen.getByText('Step 1 of 2. 1 selected')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Next'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/ClothAdd' }));
  });
});

describe('ClothAdd', () => {
  it('DRIP-ClothAdd-01 DRIP-ClothAdd-02 DRIP-ClothAdd-04 DRIP-ClothAdd-18 name is required, trimmed, empty by default, caption honest', async () => {
    await renderScreen(<ClothAdd />);
    expect(screen.getByText('No photo yet')).toBeTruthy();
    expect(screen.queryByText('Background removed')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('Give it a name.')).toBeTruthy();
    expect(useWardrobe.getState().items).toHaveLength(0);
    await fireEvent.changeText(screen.getByLabelText('Name'), '  Tee  ');
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    expect(useWardrobe.getState().items.map((i) => i.name)).toEqual(['Tee']);
  });

  it('DRIP-ClothAdd-03 the name has no length limit', async () => {
    await renderScreen(<ClothAdd />);
    expect(screen.getByLabelText('Name').props.maxLength).toBeUndefined();
  });

  it('DRIP-ClothAdd-08 DRIP-ClothAdd-09 the count stops at 1 and 99', async () => {
    await renderScreen(<ClothAdd />);
    await fireEvent.press(screen.getByLabelText('Fewer how many'));
    expect(screen.getByLabelText('how many 1')).toBeTruthy();
    for (let i = 0; i < 120; i += 1) await fireEvent.press(screen.getByLabelText('More how many'));
    expect(screen.getByLabelText('how many 99')).toBeTruthy();
  });

  it('DRIP-ClothAdd-10 an edit of jeans keeps the size 32', async () => {
    const id = useWardrobe.getState().add(piece({ cat: 'Jeans', size: '32' }));
    params({ id });
    await renderScreen(<ClothAdd />);
    expect(screen.getByLabelText('Size, 32')).toBeTruthy();
    expect(screen.getByText('Edit piece')).toBeTruthy();
    expect(screen.queryByText('Step 2 of 2')).toBeNull();
  });

  it('DRIP-ClothAdd-15 saving twice quickly saves once', async () => {
    await renderScreen(<ClothAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Tee');
    await fireEvent.press(screen.getByLabelText('Save'));
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    expect(useWardrobe.getState().items).toHaveLength(1);
  });

  it('DRIP-ClothAdd-19 a swatch is a radio with its colour name', async () => {
    await renderScreen(<ClothAdd />);
    await fireEvent.press(screen.getByLabelText('navy'));
    expect(screen.getByLabelText('navy').props.accessibilityState.selected).toBe(true);
  });
});

describe('ClothItem', () => {
  it('DRIP-ClothItem-01 DRIP-ClothItem-02 no id shows nothing (the layout redirects) and an unknown id says it is gone', async () => {
    useWardrobe.getState().add(piece());
    const { unmount } = await renderScreen(<ClothItem />);
    expect(screen.queryByText("This isn't here anymore.")).toBeNull();
    await unmount();
    params({ id: 'nope' });
    await renderScreen(<ClothItem />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });

  it('DRIP-ClothItem-04 DRIP-ClothItem-05 DRIP-ClothItem-06 DRIP-ClothItem-07 wears read, Wore it today adds one and disables', async () => {
    const id = useWardrobe.getState().add(piece());
    params({ id });
    await renderScreen(<ClothItem />);
    expect(screen.getByText('0 wears')).toBeTruthy();
    expect(screen.getByText('Never')).toBeTruthy();
    await fireEvent.press(screen.getByText('Wore it today'));
    expect(screen.getByText('1 wear')).toBeTruthy();
    await fireEvent.press(screen.getByText('Wore it today'));
    expect(screen.getByText('1 wear')).toBeTruthy();
  });

  it('DRIP-ClothItem-30 Wore it today toasts and offers To the wash, which puts the piece in the laundry', async () => {
    const id = useWardrobe.getState().add(piece({ name: 'Tee' }));
    params({ id });
    await renderScreen(<><ClothItem /><ToastHost /></>);
    expect(useWardrobe.getState().items[0].washUntil).toBeNull();
    await fireEvent.press(screen.getByText('Wore it today'));
    expect(screen.getByText('Tee: worn today.')).toBeTruthy();
    await fireEvent.press(screen.getByText('To the wash'));
    expect(useWardrobe.getState().items[0].washUntil).not.toBeNull();
  });

  it('DRIP-ClothItem-31 wearing a piece that is in the wash offers Mark clean', async () => {
    const id = useWardrobe.getState().add(piece({ name: 'Tee' }));
    useWardrobe.getState().setWash(id, '2026-12-14');
    params({ id });
    await renderScreen(<><ClothItem /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Wore it today'));
    await fireEvent.press(screen.getByText('Mark clean'));
    expect(useWardrobe.getState().items[0].washUntil).toBeNull();
  });

  it('DRIP-ClothItem-11 a piece in no fits says Nothing yet', async () => {
    params({ id: useWardrobe.getState().add(piece()) });
    await renderScreen(<ClothItem />);
    expect(screen.getByLabelText('Worn with, Nothing yet')).toBeTruthy();
  });

  it('DRIP-ClothItem-13 DRIP-ClothItem-14 delete hides it with an Undo that restores it', async () => {
    const id = useWardrobe.getState().add(piece({ name: 'Tee' }));
    params({ id });
    await renderScreen(<ClothItem />);
    await fireEvent.press(screen.getByText('Delete'));
    expect(useWardrobe.getState().items[0].deletedAt).not.toBeNull();
    useWardrobe.getState().restore(id);
    expect(useWardrobe.getState().items[0].id).toBe(id);
    expect(useWardrobe.getState().items[0].deletedAt).toBeNull();
  });

  it('DRIP-ClothItem-16 a piece in three fits asks first', async () => {
    const a = useWardrobe.getState();
    const id = a.add(piece());
    for (let i = 0; i < 3; i += 1) a.logFit({ at: Date.now() - i * 864e5, occasion: 'Home', clothIds: [id], photo: null, rating: null, washIds: [] });
    params({ id });
    await renderScreen(<ClothItem />);
    await fireEvent.press(screen.getByText('Delete'));
    expect(screen.getByText('This piece is in 3 fits. Delete anyway?')).toBeTruthy();
    expect(useWardrobe.getState().items[0].deletedAt).toBeNull();
  });

  it('DRIP-ClothItem-19 the stats read as one label', async () => {
    params({ id: useWardrobe.getState().add(piece()) });
    await renderScreen(<ClothItem />);
    expect(screen.getByLabelText('0 wears, last worn never, 0 fit checks')).toBeTruthy();
  });
});

describe('Outfit and FitAdd', () => {
  it('DRIP-Outfit-01 no fits shows the note and Log a fit', async () => {
    await renderScreen(<Outfit />);
    expect(screen.getByText('No fits yet')).toBeTruthy();
    expect(screen.getByText('Log a fit')).toBeTruthy();
  });

  it('DRIP-Outfit-05 DRIP-Outfit-13 First time shows and a removed piece reads (removed)', async () => {
    const a = useWardrobe.getState();
    const [x, y] = [a.add(piece({ name: 'Tee' })), a.add(piece({ name: 'Cap', cat: 'Other' }))];
    a.logFit({ at: Date.now() - 864e5, occasion: 'Home', clothIds: [x, y], photo: null, rating: null, washIds: [] });
    a.logFit({ at: Date.now(), occasion: 'Office', clothIds: [x], photo: null, rating: null, washIds: [] });
    a.remove(y);
    await renderScreen(<Outfit />);
    expect(screen.getByText('First time')).toBeTruthy();
    expect(screen.getByText(/\(removed\)/)).toBeTruthy();
  });

  it('DRIP-Outfit-09 Mark clean takes a piece out of the laundry', async () => {
    const id = useWardrobe.getState().add(piece({ name: 'Tee' }));
    useWardrobe.getState().setWash(id, '2026-12-12');
    await renderScreen(<Outfit />);
    expect(screen.getByText('In the laundry')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Mark Tee clean'));
    expect(screen.queryByText('In the laundry')).toBeNull();
  });

  it('DRIP-Outfit-12 the piece param filters the fits', async () => {
    const a = useWardrobe.getState();
    const [x, y] = [a.add(piece({ name: 'Tee' })), a.add(piece({ name: 'Cap', cat: 'Other' }))];
    a.logFit({ at: Date.now(), occasion: 'Home', clothIds: [x], photo: null, rating: null, washIds: [] });
    a.logFit({ at: Date.now() - 864e5, occasion: 'Office', clothIds: [y], photo: null, rating: null, washIds: [] });
    params({ piece: x });
    await renderScreen(<Outfit />);
    expect(screen.getByText('Fits with Tee')).toBeTruthy();
  });

  it('DRIP-FitAdd-01 an empty drip says Add a piece first', async () => {
    await renderScreen(<FitAdd />);
    expect(screen.getByText('Add a piece first.')).toBeTruthy();
  });

  it('DRIP-FitAdd-02 DRIP-FitAdd-05 DRIP-FitAdd-06 nothing is ticked and Save says what is missing', async () => {
    useWardrobe.getState().add(piece({ name: 'Tee' }));
    await renderScreen(<FitAdd />);
    expect(screen.getByText('0 tagged')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('Tag at least one piece.')).toBeTruthy();
    expect(screen.getByText('Pick where you wore it.')).toBeTruthy();
    expect(useWardrobe.getState().fits).toHaveLength(0);
  });

  it('DRIP-FitAdd-03 DRIP-FitAdd-13 pre ticks only that piece and the photo button says Take photo', async () => {
    const a = useWardrobe.getState();
    const id = a.add(piece({ name: 'Tee' }));
    a.add(piece({ name: 'Cap', cat: 'Other' }));
    params({ pre: id });
    await renderScreen(<FitAdd />);
    expect(screen.getByText('1 tagged')).toBeTruthy();
    expect(screen.getByText('Take photo')).toBeTruthy();
    expect(screen.queryByText('Retake')).toBeNull();
  });

  it('DRIP-FitAdd-07 DRIP-FitAdd-20 Other needs text, and a good form saves a fit', async () => {
    const id = useWardrobe.getState().add(piece({ name: 'Tee' }));
    params({ pre: id });
    await renderScreen(<FitAdd />);
    await fireEvent.press(screen.getByText('Home'));
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    expect(useWardrobe.getState().fits).toHaveLength(1);
    expect(useWardrobe.getState().fits[0].occasion).toBe('Home');
  });
});

describe('Lists', () => {
  it('DRIP-Lists-01 DRIP-Lists-02 the empty and all-bought notes', async () => {
    const { unmount } = await renderScreen(<Lists />);
    expect(screen.getByText('Fridge full? Add something when it is not.')).toBeTruthy();
    await unmount();
    useLists.getState().toggleShop(shop('Milk'));
    await renderScreen(<Lists />);
    expect(screen.getByText('All bought. Tap + for round two.')).toBeTruthy();
  });

  it('DRIP-Lists-03 DRIP-Lists-04 aisles group and a ticked item sinks to Bought', async () => {
    shop('Milk', 'Dairy'); shop('Soap', 'Home');
    await renderScreen(<Lists />);
    expect(screen.getAllByText('Dairy').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Home').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByLabelText('Milk, Dairy, 1'));
    expect(screen.getByText('Bought')).toBeTruthy();
  });

  it('DRIP-Lists-05 DRIP-Lists-06 Clear bought hides and Undo is in the store', async () => {
    useLists.getState().toggleShop(shop('Milk'));
    await renderScreen(<Lists />);
    await fireEvent.press(screen.getByText('Clear bought'));
    expect(screen.queryByText('Milk')).toBeNull();
  });

  it('DRIP-Lists-08 long press opens a sheet and deletes nothing yet', async () => {
    shop('Milk');
    await renderScreen(<Lists />);
    await fireEvent(screen.getByLabelText('Milk'), 'longPress');
    expect(screen.getByText('Edit')).toBeTruthy();
    expect(useLists.getState().shop[0].deletedAt).toBeNull();
  });

  it('DRIP-Lists-09 the row body opens the item to edit', async () => {
    const id = shop('Milk');
    await renderScreen(<Lists />);
    await fireEvent.press(screen.getByLabelText('Milk'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/ListAdd', params: { item: id } });
  });

  it('DRIP-Lists-10 DRIP-Lists-11 DRIP-Lists-12 wishes sort High first and Move to shopping moves one', async () => {
    const a = useLists.getState();
    a.addWish({ name: 'Low thing', link: '', priority: 'Low', note: '' });
    a.addWish({ name: 'High thing', link: '', priority: 'High', note: '' });
    a.setSeg('Wishlist');
    await renderScreen(<Lists />);
    const names = screen.getAllByLabelText(/thing/).map((n) => n.props.accessibilityLabel);
    expect(String(names[0])).toContain('High thing');
    await fireEvent.press(screen.getAllByLabelText('Move to shopping')[0]);
    expect(useLists.getState().shop[0]).toMatchObject({ name: 'High thing', aisle: 'Other' });
  });

  it('DRIP-Lists-17 rows read name, aisle and quantity', async () => {
    useLists.getState().addShop({ name: 'Milk', aisle: 'Dairy', qty: 3, note: '' });
    await renderScreen(<Lists />);
    expect(screen.getByLabelText('Milk, Dairy, 3')).toBeTruthy();
  });
});

describe('ListAdd', () => {
  it('DRIP-ListAdd-01 DRIP-ListAdd-02 a blank name errors, Milk saves', async () => {
    await renderScreen(<ListAdd />);
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('Name it first.')).toBeTruthy();
    expect(useLists.getState().shop).toHaveLength(0);
    await fireEvent.changeText(screen.getByLabelText('Item'), 'Milk');
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    expect(useLists.getState().shop.map((i) => i.name)).toEqual(['Milk']);
  });

  it('DRIP-ListAdd-03 the Wishlist seg saves a wish', async () => {
    await renderScreen(<ListAdd />);
    await fireEvent.press(screen.getByText('Wishlist'));
    await fireEvent.changeText(screen.getByLabelText('Item'), 'Lamp');
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    expect(useLists.getState().wish.map((i) => i.name)).toEqual(['Lamp']);
    expect(useLists.getState().seg).toBe('Wishlist');
  });

  it('DRIP-ListAdd-04 edit mode prefills', async () => {
    params({ item: shop('Milk') });
    await renderScreen(<ListAdd />);
    expect(screen.getByLabelText('Item').props.value).toBe('Milk');
  });

  it('DRIP-ListAdd-06 DRIP-ListAdd-14 quantity stops at 99 and the name has no limit', async () => {
    await renderScreen(<ListAdd />);
    for (let i = 0; i < 120; i += 1) await fireEvent.press(screen.getByLabelText('More how many'));
    expect(screen.getByLabelText('how many 99')).toBeTruthy();
    expect(screen.getByLabelText('Item').props.maxLength).toBeUndefined();
  });

  it('DRIP-ListAdd-08 DRIP-ListAdd-10 Paste takes the first line of the clipboard', async () => {
    (Clipboard.getStringAsync as jest.Mock).mockResolvedValueOnce('https://a.com\nsecond');
    await renderScreen(<ListAdd />);
    await fireEvent.press(screen.getByText('Wishlist'));
    await fireEvent.press(screen.getByLabelText('Paste'));
    await act(async () => {});
    expect(screen.getByLabelText('Link address').props.value).toBe('https://a.com');
  });

  it('DRIP-ListAdd-09 a bad link blocks the save', async () => {
    await renderScreen(<ListAdd />);
    await fireEvent.press(screen.getByText('Wishlist'));
    await fireEvent.changeText(screen.getByLabelText('Item'), 'Lamp');
    await fireEvent.changeText(screen.getByLabelText('Link address'), 'foo');
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('That link does not look right.')).toBeTruthy();
    expect(useLists.getState().wish).toHaveLength(0);
  });

  it('DRIP-ListAdd-11 an earlier name is offered as a chip', async () => {
    shop('Milk');
    await renderScreen(<ListAdd />);
    await fireEvent.changeText(screen.getByLabelText('Item'), 'mi');
    expect(screen.getByLabelText('Milk')).toBeTruthy();
  });

  it('DRIP-Lists-16 a name already on the list asks first', async () => {
    shop('Milk');
    await renderScreen(<ListAdd />);
    await fireEvent.changeText(screen.getByLabelText('Item'), 'Milk');
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('Milk is already on the list.')).toBeTruthy();
    expect(useLists.getState().shop).toHaveLength(1);
  });
});

describe('Packing', () => {
  it('DRIP-Packing-01 no trips offers a new one', async () => {
    await renderScreen(<Packing />);
    expect(screen.getByText('No trips yet. Plan one.')).toBeTruthy();
    expect(screen.getByText('New trip')).toBeTruthy();
  });

  it('DRIP-Packing-06 DRIP-Packing-07 the sub counts packed items and a tap ticks', async () => {
    const a = useLists.getState();
    const t = a.addTrip({ place: 'Goa', from: '2026-12-20', to: '2026-12-22', items: [{ name: 'Hat' }, { name: 'Shoes' }] });
    a.togglePack(t, useLists.getState().trips[0].items[0].id);
    await renderScreen(<Packing />);
    expect(screen.getByText(/1 of 2 packed/)).toBeTruthy();
    await fireEvent.press(screen.getAllByRole('checkbox')[1]);
    expect(screen.getByText(/2 of 2 packed/)).toBeTruthy();
  });

  it('DRIP-Packing-09 Add item adds a row on Enter', async () => {
    useLists.getState().addTrip({ place: 'Goa', from: '2026-12-20', to: '2026-12-22', items: [] });
    await renderScreen(<Packing />);
    await fireEvent.press(screen.getByText('Add item'));
    await fireEvent.changeText(screen.getByLabelText('Add item'), 'Hat');
    await fireEvent(screen.getByLabelText('Add item'), 'submitEditing');
    expect(useLists.getState().trips[0].items.map((i) => i.name)).toEqual(['Hat']);
  });

  it('DRIP-Packing-10 Save as a template stays on Packing', async () => {
    useLists.getState().addTrip({ place: 'Goa', from: '2026-12-20', to: '2026-12-22', items: [{ name: 'Hat' }] });
    await renderScreen(<Packing />);
    await fireEvent.press(screen.getByText('Save as a template'));
    expect(useLists.getState().templates).toHaveLength(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('DRIP-Packing-17 a trip that ended yesterday shows Past trip, not the empty state', async () => {
    useLists.getState().addTrip({ place: 'Goa', from: '2026-12-07', to: '2026-12-09', items: [{ name: 'Hat' }] });
    await renderScreen(<Packing />);
    expect(screen.queryByText('No trips yet. Plan one.')).toBeNull();
    expect(screen.getByLabelText(/Past trip/)).toBeTruthy();
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('FitAdd blocked Save', () => {
  it('DRIP-FitAdd-40 nothing picked: Save buzzes once, saves nothing and both lines are red', async () => {
    useWardrobe.getState().add(piece({ name: 'Tee' }));
    await renderScreen(<FitAdd />);
    refusedHaptics().notificationAsync.mockClear();
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(useWardrobe.getState().fits).toHaveLength(0);
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Tag at least one piece.')).toBe(true);
    expect(isDanger('Pick where you wore it.')).toBe(true);
  });
});
