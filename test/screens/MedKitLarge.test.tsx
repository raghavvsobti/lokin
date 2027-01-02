// The Med kit with a hundred medicines: find, filter, open, change, and clear out several at once.
import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));
import { router } from 'expo-router';

import MedAdd from '@/app/MedAdd';
import Medicine from '@/app/Medicine';
import { blankMed, useMedicine } from '@/features/medicine/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen, within } from '../render';

const params = (jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock }).useLocalSearchParams;
const addMed = (p: Partial<ReturnType<typeof blankMed>>) => useMedicine.getState().save({ ...blankMed(), ...p });
const live = () => useMedicine.getState().meds.filter((m) => m.deletedAt === null);
const list = () => within(screen.getByTestId('kit-list'));

/** 100 medicines: 9 expired, 6 expiring, 5 low, 10 with no date, 70 in date. */
function fill() {
  for (let i = 0; i < 100; i++) {
    const expiry = i < 9 ? '2026-10-31' : i < 15 ? '2026-12-20' : i >= 90 ? null : '2028-03-31';
    addMed({ name: `Sample ${String(i).padStart(3, '0')}`, purpose: i % 2 ? 'FEVER' : 'Cough, cold', expiry, stock: i >= 15 && i < 20 ? 1 : null });
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  registry.resetAll();
  useMedicine.setState({ meds: [], doses: [] });
  useTestClock('2026-12-10T13:00:00', 'UTC');
  params.mockReturnValue({});
});

describe('Med kit with 100 medicines', () => {
  it('GLOW-Medicine-60 a long "Expired or expiring" is folded to four and opens in place', async () => {
    fill();
    await renderScreen(<Medicine />);
    expect(screen.getByText('100 in your cabinet')).toBeTruthy();
    expect(list().queryByText('Sample 004')).toBeNull();
    await fireEvent.press(screen.getByText('Show all 15'));
    expect(list().getByText('Sample 004')).toBeTruthy();
  });

  it('GLOW-Medicine-61 typing a name finds it, and the cross brings the cabinet back', async () => {
    fill();
    await renderScreen(<Medicine />);
    await fireEvent.changeText(screen.getByLabelText('Search the Med kit'), 'sample 077');
    expect(list().getByText('Sample 077')).toBeTruthy();
    expect(screen.getByText('1 of 100')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Clear search'));
    expect(screen.queryByText('1 of 100')).toBeNull();
  });

  it('GLOW-Medicine-62 a filter and a use narrow the list together', async () => {
    fill();
    await renderScreen(<Medicine />);
    await fireEvent.press(screen.getByLabelText('Expired, 9'));
    expect(screen.getByText('9 of 100')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Used for. Pick a use'));
    await fireEvent.press(screen.getByText('Fever'));
    expect(screen.getByText('4 of 100')).toBeTruthy();
    await fireEvent.press(screen.getByText('Show all'));
    expect(screen.queryByText('4 of 100')).toBeNull();
  });

  it('GLOW-Medicine-63 no match offers to add what was typed', async () => {
    fill();
    await renderScreen(<Medicine />);
    await fireEvent.changeText(screen.getByLabelText('Search the Med kit'), 'Newmed');
    await fireEvent.press(screen.getByText('Add Newmed'));
    expect(JSON.stringify((router.push as jest.Mock).mock.calls)).toContain('Newmed');
  });

  it('GLOW-Medicine-64 a tap shows the medicine; stock, a dose and delete work from there', async () => {
    const m = addMed({ name: 'Zyxo', purpose: 'Cough', stock: 5, dose: '' });
    await renderScreen(<><Medicine /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Zyxo'));
    expect(screen.getByText('Not copied yet')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('One fewer left'));
    expect(live()[0].stock).toBe(4);
    expect(live()[0].createdAt).toBe(m.createdAt);
    await fireEvent.press(screen.getByText('Log a dose'));
    expect(useMedicine.getState().doses).toHaveLength(1);
    await fireEvent.press(list().getAllByText('Zyxo').slice(-1)[0]);
    await fireEvent.press(screen.getByText('Delete medicine'));
    expect(live()).toHaveLength(1);
    await fireEvent.press(screen.getByText('Delete'));
    expect(live()).toHaveLength(0);
    await fireEvent.press(await screen.findByText('Undo'));
    expect(live()).toHaveLength(1);
    expect(useMedicine.getState().doses[0].deletedAt).toBeNull();
  });

  it('GLOW-Medicine-65 select several: expired ones go in one step, and Undo brings every one back', async () => {
    fill();
    await renderScreen(<><Medicine /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Expired, 9'));
    await fireEvent.press(screen.getByLabelText('Sort and select'));
    await fireEvent.press(screen.getByText('Select several'));
    await fireEvent.press(screen.getByText('Select these'));
    expect(screen.getByText('9 selected')).toBeTruthy();
    await fireEvent.press(list().getByText('Sample 000'));
    await fireEvent.press(screen.getByText('Delete 8'));
    expect(live()).toHaveLength(100);
    await fireEvent.press(screen.getByText('Delete'));
    expect(live()).toHaveLength(92);
    expect(live().some((m) => m.name === 'Sample 000')).toBe(true);
    await fireEvent.press(await screen.findByText('Undo'));
    expect(live()).toHaveLength(100);
  });

  it('GLOW-Medicine-66 a long press starts selecting with that medicine ticked', async () => {
    addMed({ name: 'Zyxo' });
    await renderScreen(<Medicine />);
    await act(async () => { await fireEvent(screen.getByText('Zyxo'), 'longPress'); });
    expect(screen.getByText('1 selected')).toBeTruthy();
    await fireEvent.press(screen.getByText('Done'));
    expect(screen.getByText('1 in your cabinet')).toBeTruthy();
  });

  it('GLOW-Medicine-67 "What did you take?" lists a few and finds the rest by typing', async () => {
    fill();
    await renderScreen(<Medicine />);
    await fireEvent.press(screen.getByText('Log a dose from the kit'));
    expect(screen.getByText('79 more. Type a name or a use to find them.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Search what you took'), 'sample 088');
    await fireEvent.press(screen.getAllByText('Sample 088').slice(-1)[0]);
    expect(useMedicine.getState().doses.map((d) => d.medName)).toEqual(['Sample 088']);
  });

  it('GLOW-Medicine-69 more than eight under Today opens to all of them, so none is ever out of reach', async () => {
    for (let i = 0; i < 11; i++) addMed({ name: `Daily ${i}`, remindTimes: [480] });
    await renderScreen(<Medicine />);
    expect(screen.queryByLabelText('Take Daily 10')).toBeNull();
    await fireEvent.press(screen.getByText('Show all 11'));
    await fireEvent.press(screen.getByLabelText('Take Daily 10'));
    expect(useMedicine.getState().doses.map((d) => d.medName)).toEqual(['Daily 10']);
  });

  it('GLOW-Medicine-68 a small cabinet has no search bar', async () => {
    addMed({ name: 'Zyxo', purpose: 'Cough' });
    await renderScreen(<Medicine />);
    expect(screen.queryByLabelText('Search the Med kit')).toBeNull();
  });
});

describe('adding a shelf of medicines', () => {
  it('GLOW-MedAdd-51 Save and add another keeps the screen and clears every field', async () => {
    params.mockReturnValue({ name: 'Zyxo' });
    await renderScreen(<MedAdd />);
    expect(screen.getByLabelText('Name on the label').props.value).toBe('Zyxo');
    await fireEvent.changeText(screen.getByLabelText('Used for'), 'Cough');
    await fireEvent.press(screen.getByText('Save and add another'));
    expect(live().map((m) => [m.name, m.purpose])).toEqual([['Zyxo', 'Cough']]);
    expect(screen.getByLabelText('Name on the label').props.value).toBe('');
    expect(screen.getByLabelText('Used for').props.value).toBe('');
    expect(router.back).not.toHaveBeenCalled();
  });

  it('GLOW-MedAdd-52 a name already in the cabinet says so and still saves', async () => {
    addMed({ name: 'Zyxo', expiry: '2028-03-31' });
    await renderScreen(<MedAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name on the label'), 'zyxo');
    expect(screen.getByText('Zyxo is already in your cabinet (expiry Mar 2028). Saving keeps both.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(live()).toHaveLength(2);
  });
});
