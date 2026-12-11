import '@/features';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';

import MedAdd from '@/app/MedAdd';
import Medicine from '@/app/Medicine';
import { planMedicine } from '@/features/medicine/planners';
import { blankMed, useMedicine } from '@/features/medicine/store';
import { usePings } from '@/lib/notify';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';
import { fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';

const params = (jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock }).useLocalSearchParams;

beforeEach(() => {
  jest.clearAllMocks();
  registry.resetAll();
  useTestClock('2026-12-10T13:00:00', 'UTC');
  params.mockReturnValue({});
});
const addMed = (p: Partial<ReturnType<typeof blankMed>>) => useMedicine.getState().save({ ...blankMed(), ...p });
const pingsOff = () => usePings.setState((s) => ({ on: { ...s.on, medicine: false } }));

describe('Medicine', () => {
  it('GLOW-Medicine-01 an empty cabinet says so and offers Add medicine', async () => {
    await renderScreen(<Medicine />);
    expect(screen.getByText('Cabinet is bare.')).toBeTruthy();
    expect(screen.getAllByText('Add medicine').length).toBeGreaterThan(0);
  });

  it('GLOW-Medicine-08 the header counts live medicines only', async () => {
    addMed({ name: 'ORS' });
    const gone = addMed({ name: 'Old' });
    useMedicine.getState().remove(gone.id);
    await renderScreen(<Medicine />);
    expect(screen.getByText('1 in your cabinet')).toBeTruthy();
  });

  it('GLOW-Medicine-09 a dose today shows "Taken 9:02 AM" in the sub', async () => {
    const m = addMed({ name: 'Antacid', purpose: 'Acidity' });
    useMedicine.getState().logDose(m.id, atMin('2026-12-10', 9 * 60 + 2));
    await renderScreen(<Medicine />);
    expect(screen.getByText(/Taken 9:02\s?AM/i)).toBeTruthy();
  });

  it('GLOW-Medicine-10 HS-9 with the medicine ping off, a medicine with a time says "Reminders are off"', async () => {
    pingsOff();
    addMed({ name: 'Metformin', remindTimes: [480] });
    await renderScreen(<Medicine />);
    expect(screen.getByText(/Reminders are off/)).toBeTruthy();
  });

  it('a medicine with no purpose has no dangling "For"', async () => {
    addMed({ name: 'Plain' });
    await renderScreen(<Medicine />);
    expect(screen.queryByText(/^For\.?$/)).toBeNull();
  });

  it('GLOW-Medicine-12 a row reads name, purpose, stock and expiry', async () => {
    addMed({ name: 'Antacid', purpose: 'Acidity', stock: 4, expiry: '2026-12-22', expiryPrecision: 'day' });
    await renderScreen(<Medicine />);
    // Row (src/ui) takes no label, so the reader reads the row's texts in order.
    for (const t of ['Antacid', 'For acidity. 4 left', '12 days']) expect(screen.getByText(t)).toBeTruthy();
  });
});

describe('MedAdd', () => {
  it('GLOW-MedAdd-01 HS-1 dose, gap and most in a day start empty with "From label"', async () => {
    await renderScreen(<MedAdd />);
    expect(screen.getAllByPlaceholderText('From label').length).toBeGreaterThanOrEqual(3);
    for (const n of screen.getAllByPlaceholderText('From label')) expect(n.props.value).toBe('');
    expect(screen.queryByPlaceholderText(/\d/)).toBeNull();
  });

  it('GLOW-MedAdd-03 an empty name blocks Save', async () => {
    await renderScreen(<MedAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Add the name on the label first.')).toBeTruthy();
    expect(useMedicine.getState().meds).toHaveLength(0);
  });

  it('GLOW-MedAdd-06 the Prescribed switch shows the course dates', async () => {
    await renderScreen(<MedAdd />);
    expect(screen.queryByText('Course starts')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Prescribed'));
    expect(screen.getAllByText('Course starts').length).toBeGreaterThan(0);
  });

  it('GLOW-MedAdd-07 a denied permission still saves and says it will not ring', async () => {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, status: 'undetermined', canAskAgain: true });
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, status: 'denied', canAskAgain: false });
    await renderScreen(<MedAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name on the label'), 'Metformin');
    await fireEvent.press(screen.getByText('Add a time'));
    await fireEvent.press(screen.getByText('Save'));
    expect(useMedicine.getState().meds.map((m) => m.name)).toEqual(['Metformin']);
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
  });

  it('GLOW-MedAdd-10 HS-9 with the medicine ping off the time row says so', async () => {
    pingsOff();
    await renderScreen(<MedAdd />);
    await fireEvent.press(screen.getByText('Add a time'));
    expect(screen.getByText('The medicine ping is off in Pings.')).toBeTruthy();
  });

  it('GLOW-MedAdd-15 delete tombstones the medicine, its reminders stop and past doses keep the name', async () => {
    const m = addMed({ name: 'Metformin', remindTimes: [480] });
    useMedicine.getState().logDose(m.id);
    params.mockReturnValue({ id: m.id });
    await renderScreen(<MedAdd />);
    await fireEvent.press(screen.getByText('Delete medicine'));
    await fireEvent.press((await screen.findAllByText('Delete')).slice(-1)[0]);
    const d = useMedicine.getState();
    expect(d.meds[0].deletedAt).not.toBeNull();
    expect(planMedicine(d, Date.now())).toEqual([]);
    expect(d.doses[0]).toMatchObject({ medName: 'Metformin', deletedAt: null });
  });

  it('GLOW-MedAdd-17 back with edits asks to discard', async () => {
    await renderScreen(<MedAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name on the label'), 'X');
    await fireEvent.press(screen.getByLabelText('Back to Cancel'));
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('MedAdd blocked Save', () => {
  it('GLOW-MedAdd-40 no name: Save buzzes, saves nothing and the line is red', async () => {
    await renderScreen(<MedAdd />);
    refusedHaptics().notificationAsync.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useMedicine.getState().meds).toHaveLength(0);
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Add the name on the label first.')).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Name on the label'), 'Calpol');
    expect(screen.queryByText('Add the name on the label first.')).toBeNull();
  });
});
