import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));

import CheckIn from '@/app/CheckIn';
import Main from '@/app/index';
import { useCheckin } from '@/features/checkin/store';
import { useSalon } from '@/features/salon/store';
import { planPreview } from '@/lib/notify';
import { live } from '@/lib/record';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const today = '2026-12-13';

beforeEach(() => {
  registry.resetAll();
  useTestClock(`${today}T16:30:00`, 'Asia/Dubai');
});

describe('Check-in', () => {
  it('GLOW-CheckIn-10 typing what it was saves nothing until a tag is tapped, and the card says one tap saves', async () => {
    await renderScreen(<CheckIn />);
    await fireEvent.changeText(screen.getByLabelText('What you had for lunch'), 'Biryani');
    expect(useCheckin.getState().days).toEqual([]);
    expect(screen.getAllByText('One tap saves. Say what it was if you like.').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Save')).toHaveLength(0);
  });

  it('GLOW-CheckIn-11 one tap on Junk saves lunch with what was typed and moves it to Answered with a Change link', async () => {
    await renderScreen(<CheckIn />);
    await fireEvent.changeText(screen.getByLabelText('What you had for lunch'), 'Biryani');
    await fireEvent.press(screen.getAllByText('Junk')[1]!);
    const lunch = useCheckin.getState().days.find((d) => d.day === today)!.meals.lunch!;
    expect(lunch).toMatchObject({ what: 'Biryani', food: 'Junk', skipped: false });
    expect(screen.getByText('Biryani. Junk')).toBeTruthy();
    expect(screen.queryByLabelText('What you had for lunch')).toBeNull();
  });

  it('GLOW-CheckIn-22 a skipped meal opened with Change needs a tag again: Save is refused with a reason', async () => {
    await renderScreen(<CheckIn />);
    await fireEvent.press(screen.getAllByText('Skipped it')[0]!);
    await fireEvent.press(screen.getAllByText('Change')[0]!);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Pick healthy, okay or junk.')).toBeTruthy();
    expect(useCheckin.getState().days[0]!.meals.breakfast).toMatchObject({ skipped: true });
    await fireEvent.press(screen.getAllByText('Okay')[0]!);
    expect(useCheckin.getState().days[0]!.meals.breakfast).toMatchObject({ skipped: false, food: 'Okay' });
  });

  it('GLOW-CheckIn-23 a whole day is five taps: drinks, three meals and Neither', async () => {
    useTestClock(`${today}T22:00:00`, 'Asia/Dubai');
    await renderScreen(<CheckIn />);
    await fireEvent.press(screen.getByText('None'));
    await fireEvent.press(screen.getAllByText('Healthy')[0]!);
    await fireEvent.press(screen.getAllByText('Okay')[0]!);
    await fireEvent.press(screen.getByText('Neither'));
    await fireEvent.press(screen.getAllByText('Junk')[0]!);
    const d = useCheckin.getState().days.find((x) => x.day === today)!;
    expect(d.drinks).toBe('None');
    expect(Object.keys(d.meals).sort()).toEqual(['breakfast', 'dinner', 'lunch']);
    expect(d.groom).toEqual([]);
    expect(screen.getByText('All answered. See you tomorrow.')).toBeTruthy();
  });

  it('GLOW-CheckIn-24 This week shows a seven day strip of meals with a spoken label per day', async () => {
    useCheckin.getState().answerMeal(today, 'breakfast', { what: '', food: 'Junk', skipped: false });
    await renderScreen(<CheckIn />);
    expect(screen.getByLabelText('Sun: breakfast junk, lunch not logged, dinner not logged')).toBeTruthy();
    expect(screen.getAllByLabelText(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun): breakfast/)).toHaveLength(7);
  });

  it('GLOW-CheckIn-12 Skipped it needs no pick', async () => {
    await renderScreen(<CheckIn />);
    await fireEvent.press(screen.getAllByText('Skipped it')[0]!);
    expect(useCheckin.getState().days[0]!.meals.breakfast).toMatchObject({ skipped: true, food: null });
  });

  it('GLOW-CheckIn-13 drinks save on one tap and Party sets the last party to last night', async () => {
    await renderScreen(<CheckIn />);
    await fireEvent.press(screen.getByText('Party'));
    expect(useCheckin.getState().days[0]!.drinks).toBe('Party');
    expect(screen.getByText('Last party last night')).toBeTruthy();
  });

  it('GLOW-CheckIn-14 a haircut and beard trim also log a Salon visit for today, so Salon knows the last cut', async () => {
    await renderScreen(<CheckIn />);
    // At 4:30 pm the haircut question waits under Later today. Answer now opens it.
    await fireEvent.press(screen.getAllByText('Answer now')[0]!);
    await fireEvent.press(screen.getByText('Haircut'));
    await fireEvent.press(screen.getByText('Beard trim'));
    // Only the haircut card has a Save button: meals save on one tap.
    await fireEvent.press(screen.getByText('Save'));
    expect(useCheckin.getState().days[0]!.groom).toEqual(['Haircut', 'Beard trim']);
    const visits = live(useSalon.getState().visits).filter((v) => v.date === today);
    expect(visits).toHaveLength(1);
    expect(visits[0]!.services).toEqual(['Haircut', 'Beard trim']);
    expect(screen.getByText('Last haircut today')).toBeTruthy();
  });

  it('GLOW-CheckIn-15 grooming Save with nothing picked is refused, Neither is an answer', async () => {
    await renderScreen(<CheckIn />);
    await fireEvent.press(screen.getAllByText('Answer now')[0]!);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Pick one, or tap Neither.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Neither'));
    expect(useCheckin.getState().days[0]!.groom).toEqual([]);
    expect(live(useSalon.getState().visits)).toHaveLength(0);
  });

  it('GLOW-CheckIn-16 Yesterday can be filled in after the fact', async () => {
    await renderScreen(<CheckIn />);
    await fireEvent.press(screen.getByText('Yesterday'));
    await fireEvent.press(screen.getByText('None'));
    expect(useCheckin.getState().days.find((d) => d.day === '2026-12-12')!.drinks).toBe('None');
  });

  it('GLOW-CheckIn-17 the pings plan asks every 3 hours for what is open, and answering drops it', async () => {
    // 4:30 pm: 7 pm and 10 pm are left today.
    const keys = () => planPreview(Date.now()).map((o) => o.key).filter((k) => k.startsWith(`checkin:${today}`));
    expect(keys()).toEqual([`checkin:${today}:1140`, `checkin:${today}:1320`]);
    useCheckin.getState().answerDrinks(today, 'None');
    useCheckin.getState().answerMeal(today, 'breakfast', { what: '', food: 'Healthy', skipped: false });
    useCheckin.getState().answerMeal(today, 'lunch', { what: '', food: 'Okay', skipped: false });
    useCheckin.getState().answerGroom(today, []);
    useCheckin.getState().answerMeal(today, 'dinner', { what: '', food: 'Healthy', skipped: false });
    expect(keys()).toEqual([]);
  });

  it('GLOW-CheckIn-19 at 4:30 pm haircut and dinner wait under Later today; Yesterday asks everything', async () => {
    await renderScreen(<CheckIn />);
    expect(screen.queryByLabelText('What you had for dinner')).toBeNull();
    expect(screen.getByText('Later today')).toBeTruthy();
    expect(screen.getAllByText('Answer now')).toHaveLength(2);
    await fireEvent.press(screen.getByText('Yesterday'));
    expect(screen.getByLabelText('What you had for dinner')).toBeTruthy();
    expect(screen.queryByText('Later today')).toBeNull();
  });

  it('GLOW-CheckIn-18 Today shows a Check-in row with what is open by now', async () => {
    await renderScreen(<Main />);
    expect(screen.getByText('Check-in')).toBeTruthy();
    expect(screen.getByText('Still open: drinks last night, breakfast and lunch.')).toBeTruthy();
  });
});
