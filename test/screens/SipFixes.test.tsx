import '@/features';
import { useLocalSearchParams } from 'expo-router';

import SipAdd from '@/app/SipAdd';
import Sips from '@/app/Sips';
import { findAction } from '@/features/quick/actions';
import { useSips, type Cup, type CupSpec } from '@/features/sips/store';
import { registry } from '@/lib/registry';
import { go } from '@/lib/routes';
import { atMin } from '@/lib/time';
import { ToastHost } from '@/ui';
import { fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';

jest.mock('@/features/security/focused', () => ({ useShowing: jest.fn(() => true) }));
jest.mock('@/lib/routes', () => ({ ...jest.requireActual('@/lib/routes'), go: jest.fn() }));

const params = useLocalSearchParams as jest.Mock;
const mockShowing = (jest.requireMock('@/features/security/focused') as { useShowing: jest.Mock }).useShowing;
const T = '2026-12-10';
beforeEach(() => {
  jest.clearAllMocks();
  registry.resetAll();
  useTestClock('2026-12-10T10:00:00', 'UTC');
  params.mockReturnValue({});
  mockShowing.mockReturnValue(true);
});

const spec = (o: Partial<CupSpec> = {}): CupSpec => ({ drink: 'Flat white', size: 'Medium', milk: 'None', sugar: 'None', where: 'Home', place: '', price: null, ...o });
const live = (): Cup[] => useSips.getState().cups.filter((c) => c.deletedAt === null);

describe('sips screen fixes', () => {
  it('SIP-03 two quick taps in the same moment log one cup', async () => {
    await renderScreen(<><Sips /><ToastHost /></>);
    const tile = screen.getByLabelText('Log Coffee');
    await fireEvent.press(tile);
    await fireEvent.press(tile);
    expect(live()).toHaveLength(1);
  });

  it('SIP-03 two different drinks in a row both log', async () => {
    await renderScreen(<><Sips /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Log Coffee'));
    await fireEvent.press(screen.getByLabelText('Log Tea'));
    expect(live()).toHaveLength(2);
  });

  it('SIP-04 a new cup does not copy the price of the last cup', async () => {
    useSips.getState().add(spec({ where: 'Cafe', place: 'Corner', price: { minor: 29000, currency: 'INR' } }), atMin(T, 8 * 60, 'UTC'));
    await renderScreen(<SipAdd />);
    expect(screen.getByLabelText('Paid').props.value).toBe('');
    expect(screen.getByLabelText('Cafe').props.value).toBe('Corner');
  });

  it('SIP-05 the quick coffee action adds up the day, so the second toast says 260 mg', () => {
    findAction('coffee')!.run();
    const r = findAction('coffee')!.run();
    expect(r.toast).toBe('Coffee logged. 260 mg of caffeine today.');
  });

  it('SIP-06 with only today logged the week chart shows bars, not the empty note', async () => {
    useSips.getState().add(spec(), atMin(T, 8 * 60, 'UTC'));
    await renderScreen(<Sips />);
    expect(screen.queryByText('Log a cup and the week fills in here.')).toBeNull();
    expect(screen.getByLabelText(/^Cups per day/)).toBeTruthy();
  });

  it('SIP-08 each cup in today\'s list has a Remove button that deletes it and offers Undo', async () => {
    useSips.getState().add(spec(), atMin(T, 9 * 60, 'UTC'));
    await renderScreen(<><Sips /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Remove Flat white'));
    expect(live()).toHaveLength(0);
    await fireEvent.press(await screen.findByLabelText('Undo'));
    expect(live()).toHaveLength(1);
  });

  it('SIP-09 long press on a tile opens the size picker and a size logs that size', async () => {
    await renderScreen(<><Sips /><ToastHost /></>);
    await fireEvent(screen.getByLabelText('Log Coffee'), 'longPress');
    await fireEvent.press(await screen.findByLabelText('Log Coffee, large, 182 mg'));
    expect(live()).toHaveLength(1);
    expect(live()[0]).toMatchObject({ drink: 'Americano', size: 'Large', mg: 182 });
    expect(await screen.findByText('Logged Coffee, large')).toBeTruthy();
  });

  it('SIP-10 a tile says its size and caffeine, and the size picker is one tap away', async () => {
    await renderScreen(<Sips />);
    expect(screen.getByText('Medium, 130 mg')).toBeTruthy();
    expect(screen.getByText('Hold a drink to pick another size.')).toBeTruthy();
  });

  it('SIP-11 the top shows caffeine against the limit and the last cup line', async () => {
    useSips.getState().add(spec(), atMin(T, 8 * 60, 'UTC'));
    await renderScreen(<Sips />);
    expect(screen.getByText('130 of 400 mg')).toBeTruthy();
    expect(screen.getByText('Last cup 2 h ago.')).toBeTruthy();
  });

  it('SIP-12 tapping a cup row opens it to edit', async () => {
    const c = useSips.getState().add(spec(), atMin(T, 9 * 60, 'UTC'));
    await renderScreen(<Sips />);
    await fireEvent.press(screen.getByLabelText(/^Flat white\. /));
    expect(go).toHaveBeenCalledWith('SipAdd', { id: c.id });
  });

  it('SIP-13 saving a new cup from the form gives it its own id, so deleting one leaves the other', async () => {
    const first = useSips.getState().add(spec(), atMin(T, 8 * 60, 'UTC'));
    await renderScreen(<SipAdd />);
    await fireEvent.press(screen.getByText('Save'));
    const ids = useSips.getState().cups.map((c) => c.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    useSips.getState().remove(first.id);
    expect(live()).toHaveLength(1);
  });

  it('SIP-14 add keeps only the spec, never an id, time or mg handed in', () => {
    const old = useSips.getState().add(spec(), atMin(T, 8 * 60, 'UTC'));
    const dup = useSips.getState().add({ ...old, size: 'Large' } as unknown as CupSpec, atMin(T, 9 * 60, 'UTC'));
    expect(dup.id).not.toBe(old.id);
    expect(dup.mg).toBe(182);
  });

  it('SIP-15 the Coffee tile is still Coffee after it is tapped', async () => {
    await renderScreen(<><Sips /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Log Coffee'));
    expect(screen.getByLabelText('Log Coffee')).toBeTruthy();
    expect(screen.getByLabelText('Log Tea')).toBeTruthy();
  });

  it('SIP-21 the tiles are worked out again when the screen comes back, and stay put while it is open', async () => {
    const view = await renderScreen(<Sips />);
    expect(screen.queryByLabelText('Log Espresso')).toBeNull();
    // A cup logged elsewhere does not move the tiles while this screen stays in front.
    for (let i = 0; i < 3; i++) useSips.getState().add(spec({ drink: 'Espresso' }), atMin(T, 7 * 60 + i, 'UTC'));
    await view.rerender(<Sips />);
    expect(screen.queryByLabelText('Log Espresso')).toBeNull();
    // Another screen on top, then back: the tiles follow what was logged.
    mockShowing.mockReturnValue(false);
    await view.rerender(<Sips />);
    mockShowing.mockReturnValue(true);
    await view.rerender(<Sips />);
    expect(screen.getByLabelText('Log Espresso')).toBeTruthy();
  });
});
