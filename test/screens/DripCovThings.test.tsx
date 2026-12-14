import { PixelRatio } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import Things from '@/app/stash';
import Wardrobe from '@/app/Wardrobe';
import { useGadgets, type Gadget } from '@/features/gadgets/store';
import { useLists } from '@/features/lists/store';
import { create } from '@/lib/record';
import { useVault, type VaultIndexEntry } from '@/features/vault/store';
import { useWardrobe, type ClothInput } from '@/features/wardrobe/store';
import { registry } from '@/lib/registry';
import { diffDays } from '@/lib/time';
import { act, renderScreen, screen, fireEvent } from '../render';
import { advance, useTestClock } from '../clock';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true), getStringAsync: jest.fn(async () => '') }));

const piece = (over: Partial<ClothInput> = {}): ClothInput => ({ name: 'Tee', cat: 'Shirt', color: '#17140f', size: 'M', count: 1, season: 'All year', brand: '', photos: [], ...over });
const doc = (id: string, expires: string, over: Partial<VaultIndexEntry> = {}): VaultIndexEntry => ({ id, createdAt: 0, updatedAt: 0, deletedAt: null, type: 'ID', expires, remind: '1m', car: false, dismissedAt: null, blob: null, ...over });

/** Every rendered Text must be free to wrap. */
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
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  (router.push as jest.Mock).mockClear();
});
afterEach(() => jest.restoreAllMocks());

describe('Things', () => {
  it('DRIP-Things-30 a warranty ending within 30 days is a Handle this row that opens the gadget', async () => {
    const g = (name: string, until: string): Gadget => ({ ...create<Gadget>({ name, type: 'Laptop', photos: [], boughtOn: '2025-03-12', warrantyRemind: false, billDismissed: true, warrantyUntil: until } as never) });
    useGadgets.setState({ items: [g('Pixel', '2026-12-20'), g('Kettle', '2027-06-01')], services: [] });
    await renderScreen(<Things />);
    expect(screen.getByText('Pixel warranty')).toBeTruthy();
    expect(screen.getByText('10 days left')).toBeTruthy();
    expect(screen.queryByText('Kettle warranty')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Pixel warranty, 10 days left'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/GadgetItem' }));
  });

  it('DRIP-Things-07 the setting Show document names puts the real name on the row', async () => {
    useVault.setState({ docs: [doc('a', '2026-12-28', { name: 'Passport' })], settings: { ...useVault.getState().settings, showNamesInAlerts: true } });
    await renderScreen(<Things />);
    expect(screen.getByText('Passport')).toBeTruthy();
    expect(screen.queryByText('ID document')).toBeNull();
  });

  it('DRIP-Things-31 a document row opens the vault on that document once unlocked', async () => {
    useVault.setState({ docs: [doc('a', '2026-12-28')] });
    await renderScreen(<Things />);
    await fireEvent.press(screen.getByLabelText('ID document, 18 days left'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/Vault', params: { doc: 'a' } });
  });

  it('DRIP-Things-08 a document that expired yesterday shows the trail Expired', async () => {
    useVault.setState({ docs: [doc('b', '2026-12-09')] });
    await renderScreen(<Things />);
    expect(screen.getByText('Handle this')).toBeTruthy();
    expect(screen.getByText('Expired')).toBeTruthy();
  });

  it('DRIP-Things-11 a trip in 10 days with one item unticked reads Pack for X, 10 days left', async () => {
    useLists.getState().addTrip({ place: 'Goa', from: '2026-12-20', to: '2026-12-22', items: [{ name: 'Hat' }, { name: 'Shoes' }] });
    const t = useLists.getState().trips[0];
    useLists.getState().togglePack(t.id, t.items[0].id);
    await renderScreen(<Things />);
    expect(screen.getByText('Pack for Goa')).toBeTruthy();
    expect(screen.getByText('10 days left')).toBeTruthy();
  });

  it('DRIP-Things-12 28 March to 30 March is 2 days across the spring DST change', () => {
    expect(diffDays('2027-03-28', '2027-03-30')).toBe(2);
    expect(diffDays('2026-10-24', '2026-10-26')).toBe(2);
  });

  it('DRIP-Things-12 the trip trail counts calendar days when the clock is in New York across DST', async () => {
    useTestClock('2027-03-28T20:00:00', 'America/New_York');
    useLists.getState().addTrip({ place: 'Rome', from: '2027-03-30', to: '2027-04-02', items: [{ name: 'Hat' }] });
    await renderScreen(<Things />);
    expect(screen.getByText('2 days left')).toBeTruthy();
  });

  it('DRIP-Things-13 the trail drops from 2 days left to 1 day left after midnight', async () => {
    useTestClock('2026-12-10T23:59:30');
    useLists.getState().addTrip({ place: 'Goa', from: '2026-12-12', to: '2026-12-14', items: [{ name: 'Hat' }] });
    await renderScreen(<Things />);
    expect(screen.getByText('2 days left')).toBeTruthy();
    await act(async () => { advance(60_000); });
    expect(screen.getByText('1 day left')).toBeTruthy();
    expect(screen.queryByText('2 days left')).toBeNull();
  });

  it('DRIP-Things-15 at font scale 2 a 60 character title wraps and nothing is clipped', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    const place = 'Trip to the very long named town of Llanfairpwllgwyngyllgogery';
    expect(place.length).toBeGreaterThanOrEqual(60);
    useLists.getState().addTrip({ place, from: '2026-12-12', to: '2026-12-14', items: [{ name: 'Hat' }] });
    await renderScreen(<Things />);
    expect(screen.getByText(`Pack for ${place}`)).toBeTruthy();
    noClip();
  });
});

describe('Wardrobe', () => {
  it('DRIP-Wardrobe-02 Add a piece on the empty drip opens ClothPhotos', async () => {
    await renderScreen(<Wardrobe />);
    await fireEvent.press(screen.getByText('Add a piece'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/ClothPhotos' }));
  });

  it('DRIP-Wardrobe-12 the second button reads Share list and not Export', async () => {
    useWardrobe.getState().add(piece());
    await renderScreen(<Wardrobe />);
    expect(screen.getByText('Share list')).toBeTruthy();
    expect(screen.queryByText('Export')).toBeNull();
  });

  it('DRIP-Wardrobe-17 at font scale 2 an 80 character name wraps and the tiles stay', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    const name = 'A'.repeat(40) + ' ' + 'b'.repeat(39);
    useWardrobe.getState().add(piece({ name, cat: 'Jacket' }));
    await renderScreen(<Wardrobe />);
    await fireEvent.press(screen.getByLabelText('Jackets, 1 piece'));
    expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getAllByLabelText(/, \d+ pieces?$/)).toHaveLength(4);
    noClip();
  });

  it('DRIP-Wardrobe-18 a tile reads Jackets, 4 pieces and carries the selected state', async () => {
    useWardrobe.getState().add(piece({ cat: 'Jacket', count: 4 }));
    await renderScreen(<Wardrobe />);
    const tile = screen.getByLabelText('Jackets, 4 pieces');
    expect(tile.props.accessibilityRole).toBe('button');
    expect(tile.props.accessibilityState.selected).toBe(false);
    await fireEvent.press(tile);
    expect(screen.getByLabelText('Jackets, 4 pieces').props.accessibilityState.selected).toBe(true);
  });
});
