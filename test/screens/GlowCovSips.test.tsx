import '@/features';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';

import SipAdd from '@/app/SipAdd';
import Sips from '@/app/Sips';
import { useSips, type Cup, type CupSpec } from '@/features/sips/store';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';
import { ToastHost } from '@/ui';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';
import { pickerCalls, queuePicked, setLocale, wallDate, asAndroid } from '../mocks';

// The date dialogs here are the Android ones. Jest runs as iOS.
beforeEach(asAndroid);

const params = useLocalSearchParams as jest.Mock;
const T = '2026-12-10';

beforeEach(() => {
  jest.clearAllMocks();
  registry.resetAll();
  useTestClock('2026-12-10T10:00:00', 'UTC');
  params.mockReturnValue({});
});

const spec = (o: Partial<CupSpec> = {}): CupSpec => ({ drink: 'Flat white', size: 'Medium', milk: 'None', sugar: 'None', where: 'Home', place: '', price: null, ...o });
const live = (): Cup[] => useSips.getState().cups.filter((c) => c.deletedAt === null);
const radio = (name: string) => screen.getByRole('radio', { name });

describe('Sips', () => {
  it('GLOW-Sips-06 a quick button logs a cup, shows a toast with Undo and buzzes', async () => {
    await renderScreen(<><Sips /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Log Coffee'));
    expect(live()).toHaveLength(1);
    expect(live()[0]).toMatchObject({ drink: 'Americano', size: 'Medium' });
    expect(await screen.findByText('Logged Coffee')).toBeTruthy();
    expect(screen.getByLabelText('Undo')).toBeTruthy();
    expect(Haptics.impactAsync).toHaveBeenCalled();
  });

  it('GLOW-Sips-07 Undo on the toast tombstones the cup', async () => {
    await renderScreen(<><Sips /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Log Coffee'));
    const id = useSips.getState().cups[0].id;
    await fireEvent.press(await screen.findByLabelText('Undo'));
    expect(live()).toHaveLength(0);
    expect(useSips.getState().cups.find((c) => c.id === id)?.deletedAt).not.toBeNull();
  });

  it('GLOW-Sips-14 deleting a cup from its row removes it and Undo restores it (long press menu, not swipe)', async () => {
    useSips.getState().add(spec(), atMin(T, 9 * 60, 'UTC'));
    await renderScreen(<><Sips /><ToastHost /></>);
    await fireEvent(screen.getByLabelText(/^Flat white\. /), 'longPress');
    await fireEvent.press(await screen.findByText('Delete'));
    expect(live()).toHaveLength(0);
    expect(screen.getByText('No cups yet today.')).toBeTruthy();
    await fireEvent.press(await screen.findByLabelText('Undo'));
    expect(live()).toHaveLength(1);
    expect(screen.queryByText('No cups yet today.')).toBeNull();
  });

  it('GLOW-Sips-15 a cup priced in EUR shows the euro sign', async () => {
    useSips.getState().add(spec({ price: { minor: 450, currency: 'EUR' } }), atMin(T, 9 * 60, 'UTC'));
    await renderScreen(<Sips />);
    expect(screen.getByText('€4.50')).toBeTruthy();
    expect(screen.queryByText(/₹/)).toBeNull();
  });

  it('GLOW-Sips-16 tapping a usual logs one cup and does not navigate', async () => {
    useSips.getState().saveUsual(spec({ drink: 'Latte', milk: 'Oat' }));
    await renderScreen(<Sips />);
    await fireEvent.press(screen.getByLabelText(/^Log Latte, oat\./i));
    expect(live()).toHaveLength(1);
    expect(live()[0]).toMatchObject({ drink: 'Latte', milk: 'Oat' });
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('SipAdd', () => {
  it('GLOW-SipAdd-01 with no cups and no usuals the form is Americano, Medium, None, None, Home', async () => {
    await renderScreen(<SipAdd />);
    expect(radio('Americano').props.accessibilityState).toMatchObject({ checked: true });
    expect(radio('Medium').props.accessibilityState).toMatchObject({ selected: true });
    expect(radio('Home').props.accessibilityState).toMatchObject({ selected: true });
    const none = screen.getAllByRole('radio', { name: 'None' }); // Milk, then Sugar
    expect(none).toHaveLength(2);
    for (const r of none) expect(r.props.accessibilityState.selected).toBe(true);
    expect(screen.queryByLabelText('Cafe')).toBeNull();
  });

  it('GLOW-SipAdd-02 a usual param fills the form from that usual', async () => {
    const u = useSips.getState().saveUsual(spec({ drink: 'Latte', size: 'Large', milk: 'Oat', sugar: '1 spoon', where: 'Cafe', place: 'Corner', price: { minor: 320, currency: 'USD' } }));
    params.mockReturnValue({ usual: u.id });
    await renderScreen(<SipAdd />);
    expect(radio('Latte').props.accessibilityState).toMatchObject({ checked: true });
    expect(radio('Large').props.accessibilityState).toMatchObject({ selected: true });
    expect(radio('Oat').props.accessibilityState).toMatchObject({ selected: true });
    expect(radio('1 spoon').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByLabelText('Cafe').props.value).toBe('Corner');
    expect(screen.getByLabelText('Paid').props.value).toBe('3.2');
  });

  it('GLOW-SipAdd-03 the date picker allows today and 30 days back, not the future and not 31 days back', async () => {
    await renderScreen(<SipAdd />);
    await fireEvent.press(screen.getByLabelText(/^Date, /));
    const call = pickerCalls()[0] as { mode: string; minimumDate: Date; maximumDate: Date };
    expect(call.mode).toBe('date');
    expect(call.maximumDate).toEqual(wallDate(2026, 12, 10));
    expect(call.minimumDate).toEqual(wallDate(2026, 11, 10));
  });

  it('GLOW-SipAdd-05 yesterday 22:00 chosen and saved stores yesterday 22:00', async () => {
    await renderScreen(<SipAdd />);
    queuePicked(wallDate(2026, 12, 9));
    await fireEvent.press(screen.getByLabelText(/^Date, /));
    queuePicked(wallDate(2026, 12, 9, 22 * 60));
    await fireEvent.press(screen.getByLabelText(/^Time, /));
    await fireEvent.press(screen.getByText('Save'));
    expect(live()).toHaveLength(1);
    expect(live()[0].at).toBe(atMin('2026-12-09', 22 * 60, 'UTC'));
    expect(router.back).toHaveBeenCalled();
  });

  it('GLOW-SipAdd-06 with Where set to Home there is no cafe field', async () => {
    await renderScreen(<SipAdd />);
    expect(radio('Home').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.queryByLabelText('Cafe')).toBeNull();
    expect(screen.queryByPlaceholderText('Cafe name')).toBeNull();
    await fireEvent.press(radio('Cafe'));
    expect(screen.getByLabelText('Cafe')).toBeTruthy();
  });

  it('GLOW-SipAdd-07 with three earlier places, choosing Cafe shows three place chips', async () => {
    for (const [i, place] of ['Alpha', 'Beta', 'Gamma'].entries()) useSips.getState().add(spec({ where: 'Cafe', place }), atMin(T, (6 + i) * 60, 'UTC'));
    useSips.getState().add(spec({ where: 'Home' }), atMin(T, 9 * 60, 'UTC')); // the latest cup was at home, so the form opens on Home
    await renderScreen(<SipAdd />);
    expect(screen.queryByRole('radio', { name: 'Alpha' })).toBeNull();
    await fireEvent.press(radio('Cafe'));
    for (const p of ['Alpha', 'Beta', 'Gamma']) expect(radio(p)).toBeTruthy();
    await fireEvent.press(radio('Beta'));
    expect(screen.getByLabelText('Cafe').props.value).toBe('Beta');
  });

  it('GLOW-SipAdd-09 with JPY a price with decimals is refused and a whole price saves', async () => {
    setLocale({ languageTag: 'ja-JP', regionCode: 'JP', currencyCode: 'JPY' });
    await renderScreen(<SipAdd />);
    await fireEvent.changeText(screen.getByLabelText('Paid'), '4.5');
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Enter the price as a number.')).toBeTruthy();
    expect(live()).toHaveLength(0);
    await fireEvent.changeText(screen.getByLabelText('Paid'), '450');
    await fireEvent.press(screen.getByText('Save'));
    expect(live()[0].price).toEqual({ minor: 450, currency: 'JPY' });
  });

  it('GLOW-SipAdd-10 a fresh form has "Save as a usual" unchecked', async () => {
    await renderScreen(<SipAdd />);
    expect(screen.getByRole('checkbox', { name: 'Save as a usual' }).props.accessibilityState.checked).toBe(false);
    await fireEvent.press(screen.getByText('Save'));
    expect(useSips.getState().usuals).toHaveLength(0);
  });

  it('GLOW-SipAdd-13 Delete in edit mode confirms, tombstones the cup and leaves an Undo toast', async () => {
    const cup = useSips.getState().add(spec(), atMin(T, 9 * 60, 'UTC'));
    params.mockReturnValue({ id: cup.id });
    await renderScreen(<><SipAdd /><ToastHost /></>);
    expect(screen.getByText('Edit cup')).toBeTruthy();
    await fireEvent.press(screen.getByText('Delete'));
    expect(await screen.findByText('Delete this cup?')).toBeTruthy();
    expect(live()).toHaveLength(1);
    await fireEvent.press(screen.getAllByText('Delete').at(-1)!);
    expect(live()).toHaveLength(0);
    expect(router.back).toHaveBeenCalled();
    expect(await screen.findByText('Deleted a cup')).toBeTruthy();
    await act(async () => { await fireEvent.press(screen.getByLabelText('Undo')); });
    expect(live()).toHaveLength(1);
  });

  it('GLOW-SipAdd-15 the size pills announce the selected state of "Large"', async () => {
    await renderScreen(<SipAdd />);
    expect(screen.getByText('Size')).toBeTruthy();
    expect(radio('Large').props.accessibilityState).toMatchObject({ selected: false });
    await fireEvent.press(radio('Large'));
    expect(radio('Large').props.accessibilityState).toMatchObject({ selected: true });
    expect(radio('Medium').props.accessibilityState).toMatchObject({ selected: false });
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('SipAdd blocked Save', () => {
  it('GLOW-SipAdd-40 a price that is not a number: Save buzzes, saves nothing and the line is red', async () => {
    await renderScreen(<SipAdd />);
    await fireEvent.changeText(screen.getByLabelText('Paid'), '..');
    refusedHaptics().notificationAsync.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(live()).toHaveLength(0);
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Enter the price as a number.')).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Paid'), '4');
    expect(screen.queryByText('Enter the price as a number.')).toBeNull();
  });
});
