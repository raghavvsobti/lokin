// Meds: one tap from the reminder, the Med kit and the daily check-in.
import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));
import * as Notifications from 'expo-notifications';

import CheckIn from '@/app/CheckIn';
import Medicine from '@/app/Medicine';
import { useCheckin } from '@/features/checkin/store';
import { planMedicine } from '@/features/medicine/planners';
import { blankMed, useMedicine } from '@/features/medicine/store';
import { runAction } from '@/lib/notify/actions';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

const today = '2026-12-13';
const addMed = (p: Partial<ReturnType<typeof blankMed>>) => useMedicine.getState().save({ ...blankMed(), ...p });
const dosesOf = (id: string) => useMedicine.getState().doses.filter((d) => d.medId === id && d.deletedAt === null);

beforeEach(() => {
  registry.resetAll();
  useMedicine.setState({ meds: [], doses: [] });
  useCheckin.setState({ days: [] });
  useTestClock(`${today}T16:30:00`, 'Asia/Dubai');
});

describe('meds are easy to log', () => {
  it('MEDS-EASY-01 a medicine reminder carries a Taken button that logs the dose', () => {
    const m = addMed({ name: 'Vitamin D', remindTimes: [540] });
    const [req] = planMedicine(useMedicine.getState(), Date.now());
    expect(req).toMatchObject({ category: 'medicine', params: { med: m.id } });
    expect(runAction('medicine', 'taken', { params: { med: m.id } })).toBe(true);
    expect(dosesOf(m.id)).toHaveLength(1);
    expect(runAction('medicine', Notifications.DEFAULT_ACTION_IDENTIFIER, { params: { med: m.id } })).toBe(false);
  });

  it('MEDS-EASY-02 the Med kit logs a medicine without a reminder in one tap', async () => {
    const m = addMed({ name: 'Paracetamol', purpose: 'Fever and pain' });
    await renderScreen(<Medicine />);
    await fireEvent.press(screen.getByText('Log a dose from the kit'));
    expect(screen.getByText('What did you take?')).toBeTruthy();
    const rows = screen.getAllByText('Paracetamol');
    await fireEvent.press(rows[rows.length - 1]!);
    expect(dosesOf(m.id)).toHaveLength(1);
  });

  it('MEDS-EASY-03 check-in asks about meds, a tick logs a dose, Done answers it', async () => {
    const m = addMed({ name: 'Vitamin D', remindTimes: [540] });
    addMed({ name: 'Paracetamol', purpose: 'Fever and pain' });
    await renderScreen(<CheckIn />);
    expect(screen.getByText('Took your meds today?')).toBeTruthy();
    expect(screen.queryByText('Paracetamol')).toBeNull();
    await fireEvent.press(screen.getByText('Vitamin D'));
    expect(dosesOf(m.id)).toHaveLength(1);
    await fireEvent.press(screen.getByText('Done'));
    expect(useCheckin.getState().days.find((d) => d.day === today)?.meds).toBe(true);
    expect(screen.getByText('Logged in your Med kit')).toBeTruthy();
  });

  it('MEDS-EASY-04 stored medicine is not a daily question: no schedule, no meds question', async () => {
    addMed({ name: 'Paracetamol', purpose: 'Fever and pain' });
    await renderScreen(<CheckIn />);
    expect(screen.queryByText('Took your meds today?')).toBeNull();
  });
});
