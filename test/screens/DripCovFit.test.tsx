import { BackHandler } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import FitAdd from '@/app/FitAdd';
import Outfit from '@/app/Outfit';
import { useWardrobe, type ClothInput } from '@/features/wardrobe/store';
import type { MediaRef } from '@/lib/media';
import { formatDay } from '@/lib/format';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { act, fireEvent, renderScreen, screen } from '../render';
import { advance, useTestClock } from '../clock';
import { pickerCalls, asAndroid } from '../mocks';

// The date dialogs here are the Android ones. Jest runs as iOS.
beforeEach(asAndroid);

const piece = (over: Partial<ClothInput> = {}): ClothInput => ({ name: 'Tee', cat: 'Shirt', color: '#17140f', size: 'M', count: 1, season: 'All year', brand: '', photos: [], ...over });
const params = (p: Record<string, string>) => (useLocalSearchParams as jest.Mock).mockReturnValue(p);
const DAY = 864e5;

type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] | null };
/** Every host node of the rendered tree that passes `pred`. */
const findAll = (pred: (n: Node) => boolean): Node[] => {
  const out: Node[] = [];
  const walk = (n: Node | string | null | (Node | string)[]) => {
    if (!n || typeof n === 'string') return;
    if (Array.isArray(n)) return n.forEach(walk);
    if (pred(n)) out.push(n);
    (n.children ?? []).forEach(walk);
  };
  walk(screen.toJSON() as never);
  return out;
};
const pics = () => findAll((n) => { const st = n.props.style as { width?: number; height?: number; overflow?: string } | undefined; return st?.width === 100 && st?.height === 100 && st?.overflow === 'hidden'; });
const photo: MediaRef = { id: 'ph', path: 'media/wardrobe/ph.jpg', kind: 'photo', mime: 'image/jpeg', bytes: 10, w: 100, h: 100, createdAt: 1 };
const log = (ids: string[], at = Date.now(), occasion = 'Home', ph: MediaRef | null = null) =>
  useWardrobe.getState().logFit({ at, occasion, clothIds: ids, photo: ph, rating: null, washIds: [] });
const add = (name: string, cat: ClothInput['cat'] = 'Shirt') => useWardrobe.getState().add(piece({ name, cat }));

function captureBack() {
  const handlers: (() => boolean)[] = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_n: string, fn: () => boolean) => {
    handlers.push(fn);
    return { remove: () => { handlers.splice(handlers.indexOf(fn), 1); } };
  }) as never);
  return () => { for (const h of [...handlers].reverse()) if (h()) return true; return false; };
}

beforeEach(() => {
  useTestClock('2026-12-10T12:00:00');
  registry.resetAll();
  params({});
  (router as unknown as { dismissTo: jest.Mock }).dismissTo = jest.fn();
  (router.push as jest.Mock).mockClear();
});
afterEach(() => jest.restoreAllMocks());

describe('Outfit', () => {
  it('DRIP-Outfit-02 a fit with a photo shows the photo on the card', async () => {
    log([add('Tee')], Date.now(), 'Home', photo);
    await renderScreen(<Outfit />);
    expect(JSON.stringify(screen.toJSON())).toContain('media/wardrobe/ph.jpg');
    expect(pics()).toHaveLength(0);
  });

  it('DRIP-Outfit-03 a fit with five pieces shows three pictures and a +2 chip', async () => {
    log(['a', 'b', 'c', 'd', 'e'].map((n) => add(n)));
    await renderScreen(<Outfit />);
    expect(pics()).toHaveLength(3);
    expect(screen.getByText('+2')).toBeTruthy();
  });

  it('DRIP-Outfit-06 tapping a history row opens a sheet with Edit and Delete', async () => {
    const t = add('Tee');
    log([t], Date.now(), 'Office');
    log([t], Date.now() - DAY, 'Home');
    await renderScreen(<Outfit />);
    expect(screen.queryByText('Edit')).toBeNull();
    await fireEvent.press(screen.getByText('Home'));
    expect(screen.getByText('Edit')).toBeTruthy();
    expect(screen.getByText('Delete')).toBeTruthy();
  });

  it('DRIP-Outfit-07 Delete in the sheet hides the fit and shows an Undo snackbar', async () => {
    const t = add('Tee');
    const old = log([t], Date.now() - DAY, 'Home');
    log([t], Date.now(), 'Office');
    await renderScreen(<><Outfit /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Home'));
    await fireEvent.press(screen.getByText('Delete'));
    expect(useWardrobe.getState().fits.find((f) => f.id === old)!.deletedAt).not.toBeNull();
    expect(screen.getByText('Fit deleted.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(useWardrobe.getState().fits.find((f) => f.id === old)!.deletedAt).toBeNull();
  });

  it('DRIP-Outfit-13 a fit that used a deleted piece reads (removed)', async () => {
    const [x, y] = [add('Tee'), add('Cap', 'Other')];
    log([x, y], Date.now() - DAY);
    log([x]);
    useWardrobe.getState().remove(y);
    await renderScreen(<Outfit />);
    expect(screen.getByText(/Tee, cap \(removed\)/)).toBeTruthy();
  });

  it('DRIP-Outfit-15 the top card reads day, occasion, number of pieces and times worn', async () => {
    const [x, y] = [add('Tee'), add('Cap', 'Other')];
    log([x, y], Date.now(), 'Office');
    await renderScreen(<Outfit />);
    expect(screen.getByLabelText('Today, Office, 2 pieces, First time')).toBeTruthy();
  });
});

describe('FitAdd', () => {
  it('DRIP-FitAdd-04 Same as last time ticks the clean pieces of the last fit', async () => {
    const [x, y, z] = [add('Tee'), add('Cap', 'Other'), add('Coat', 'Jacket')];
    log([x, y, z], Date.now() - DAY);
    useWardrobe.getState().setWash(y, '2026-12-12');
    await renderScreen(<FitAdd />);
    expect(screen.getByText('0 tagged')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Same as last time'));
    expect(screen.getByText('2 tagged')).toBeTruthy();
    expect(screen.getByLabelText('Tee').props.accessibilityState.checked).toBe(true);
    expect(screen.getByLabelText('Coat').props.accessibilityState.checked).toBe(true);
  });

  it('DRIP-FitAdd-05 Save with nothing ticked says Tag at least one piece. and saves nothing', async () => {
    add('Tee');
    await renderScreen(<FitAdd />);
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('Tag at least one piece.')).toBeTruthy();
    expect(useWardrobe.getState().fits).toHaveLength(0);
  });

  it('DRIP-FitAdd-06 Save with no occasion says Pick where you wore it.', async () => {
    params({ pre: add('Tee') });
    await renderScreen(<FitAdd />);
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('Pick where you wore it.')).toBeTruthy();
    expect(screen.queryByText('Tag at least one piece.')).toBeNull();
    expect(useWardrobe.getState().fits).toHaveLength(0);
  });

  it('DRIP-FitAdd-09 the date picker cannot go past today', async () => {
    add('Tee');
    await renderScreen(<FitAdd />);
    await fireEvent.press(screen.getByLabelText(/^Date/));
    const max = pickerCalls()[0].maximumDate as Date;
    expect(max.getFullYear()).toBe(2026);
    expect(max.getMonth()).toBe(11);
    expect(max.getDate()).toBe(10);
  });

  it('DRIP-FitAdd-10 a shirt goes to the wash by default and jeans do not', async () => {
    const [s, j] = [add('Tee'), add('Blue jeans', 'Jeans')];
    await renderScreen(<FitAdd />);
    await fireEvent.press(screen.getByLabelText('Tee'));
    await fireEvent.press(screen.getByLabelText('Blue jeans'));
    expect(screen.getByLabelText('Send worn pieces to the wash').props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByText('Home'));
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    const items = useWardrobe.getState().items;
    expect(items.find((i) => i.id === s)!.washUntil).not.toBeNull();
    expect(items.find((i) => i.id === j)!.washUntil).toBeNull();
  });

  it('DRIP-FitAdd-13 with no photo the button reads Take photo', async () => {
    add('Tee');
    await renderScreen(<FitAdd />);
    expect(screen.getByText('Take photo')).toBeTruthy();
    expect(screen.queryByText('Retake')).toBeNull();
    expect(screen.queryByText('Remove')).toBeNull();
  });

  it('DRIP-FitAdd-14 with a photo the button reads Retake and Remove shows', async () => {
    const fit = log([add('Tee')], Date.now(), 'Home', photo);
    params({ fit });
    await renderScreen(<FitAdd />);
    expect(screen.getByText('Retake')).toBeTruthy();
    expect(screen.getByText('Remove')).toBeTruthy();
    expect(screen.queryByText('Take photo')).toBeNull();
    await fireEvent.press(screen.getByText('Remove'));
    expect(screen.getByText('Take photo')).toBeTruthy();
  });

  it('DRIP-FitAdd-16 a piece deleted while the form is open is ignored on save', async () => {
    const [x, y] = [add('Tee'), add('Cap', 'Other')];
    await renderScreen(<FitAdd />);
    await fireEvent.press(screen.getByLabelText('Tee'));
    await fireEvent.press(screen.getByLabelText('Cap'));
    await act(async () => { useWardrobe.getState().remove(y); });
    await fireEvent.press(screen.getByText('Home'));
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    const fits = useWardrobe.getState().fits;
    expect(fits).toHaveLength(1);
    expect(fits[0].clothIds).toEqual([x]);
  });

  it('DRIP-FitAdd-17 Android back on a dirty form asks Discard this fit?', async () => {
    const back = captureBack();
    add('Tee');
    await renderScreen(<FitAdd />);
    await fireEvent.press(screen.getByLabelText('Tee'));
    await act(async () => { back(); });
    expect(screen.getByText('Discard this fit?')).toBeTruthy();
  });

  it('DRIP-FitAdd-18 the chosen date stays put when the clock passes midnight', async () => {
    useTestClock('2026-12-10T23:59:30');
    add('Tee');
    await renderScreen(<FitAdd />);
    expect(screen.getByText(formatDay('2026-12-10', 'long'))).toBeTruthy();
    await act(async () => { advance(120_000); });
    expect(screen.getByText(formatDay('2026-12-10', 'long'))).toBeTruthy();
    expect(screen.queryByText(formatDay('2026-12-11', 'long'))).toBeNull();
  });

  it('DRIP-FitAdd-19 tagging thirty pieces updates a live region to 30 tagged', async () => {
    for (let i = 0; i < 30; i += 1) add(`Piece ${i}`);
    await renderScreen(<FitAdd />);
    for (let i = 0; i < 30; i += 1) await fireEvent.press(screen.getByLabelText(`Piece ${i}`));
    const line = screen.getByText('30 tagged');
    expect(line.props.accessibilityLiveRegion).toBe('polite');
  });
});
