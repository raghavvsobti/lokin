import { useLocalSearchParams, router } from 'expo-router';

import ExercisePick from '@/app/ExercisePick';
import GymPlanEdit from '@/app/GymPlanEdit';
import { planFrom, TEMPLATE, useGym } from '@/features/gym/store';
import { useGymDraft } from '@/features/gym/draft';
import { saveAlarm } from '@/features/alarms/actions';
import { newAlarm } from '@/features/alarms/store';
import { registry } from '@/lib/registry';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';

const params = useLocalSearchParams as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  registry.resetAll();
  useGymDraft.getState().clear();
  useTestClock('2026-12-10T10:00:00', 'UTC');
  params.mockReturnValue({});
});

const ppl = () => useGym.getState().savePlan({ split: 'PPL', days: planFrom(TEMPLATE.PPL), defaultRestSec: 90, units: 'kg', alarmId: null });

describe('GymPlanEdit draft and the picker', () => {
  it('GLOW-GymPlanEdit-15 a day row opens the picker on the editor draft', async () => {
    ppl();
    await renderScreen(<GymPlanEdit />);
    await fireEvent.press(screen.getByLabelText(/^Monday, Push, 6 exercises/));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ params: { day: '0', draft: '1' } }));
  });

  it('GLOW-GymPlanEdit-16 a pick on the draft leaves the stored plan alone', async () => {
    ppl();
    const stored = JSON.stringify(useGym.getState().days);
    useGymDraft.getState().begin({ split: 'PPL', days: useGym.getState().days });
    params.mockReturnValue({ day: '0', draft: '1' });
    await renderScreen(<ExercisePick />);
    await fireEvent.press(screen.getByLabelText('Add Pull-up to Push day'));
    expect(useGymDraft.getState().draft?.days[0].exercises).toContain('pull-up');
    expect(JSON.stringify(useGym.getState().days)).toBe(stored);
  });

  it('GLOW-GymPlanEdit-01 a changed draft asks on Cancel and Discard keeps the stored plan', async () => {
    ppl();
    const stored = JSON.stringify(useGym.getState().days);
    await renderScreen(<GymPlanEdit />);
    await act(() => useGymDraft.getState().toggleEx(0, 'pull-up'));
    await fireEvent.press(screen.getByLabelText('Back to Cancel'));
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
    await fireEvent.press(await screen.findByText('Discard'));
    expect(JSON.stringify(useGym.getState().days)).toBe(stored);
  });

  it('GLOW-GymPlanEdit-04 Save writes the draft, picks included, in one store write', async () => {
    ppl();
    await renderScreen(<GymPlanEdit />);
    await act(() => useGymDraft.getState().toggleEx(0, 'pull-up'));
    const spy = jest.spyOn(useGym.getState(), 'savePlan');
    await fireEvent.press(screen.getByText('Save'));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(useGym.getState().days[0].exercises).toContain('pull-up');
    expect(router.back).toHaveBeenCalled();
  });

  it('GLOW-GymPlanEdit-03 an untouched draft leaves with no prompt', async () => {
    ppl();
    await renderScreen(<GymPlanEdit />);
    await fireEvent.press(screen.getByLabelText('Back to Cancel'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect(router.back).toHaveBeenCalled();
  });

  it('GLOW-ExercisePick-03 pick mode from GymDay (no draft) adds to the stored plan', async () => {
    ppl();
    params.mockReturnValue({ day: '1' });
    await renderScreen(<ExercisePick />);
    await fireEvent.press(screen.getByLabelText('Add Pull-up to Pull day'));
    expect(useGym.getState().days[1].exercises).toContain('pull-up');
    expect(screen.getByText(/7 added/)).toBeTruthy();
  });

  it('GLOW-ExercisePick-01 browse mode has no Add buttons and never edits the plan', async () => {
    ppl();
    const stored = JSON.stringify(useGym.getState().days);
    await renderScreen(<ExercisePick />);
    expect(screen.getByText(/^Browse\. \d+ exercises$/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Add /)).toBeNull();
    expect(JSON.stringify(useGym.getState().days)).toBe(stored);
  });

  it('GLOW-GymPlanEdit-12 no linked alarm reads "Off" and opens AlarmEdit linked back to the editor', async () => {
    ppl();
    await renderScreen(<GymPlanEdit />);
    expect(screen.getByText('Off')).toBeTruthy();
    await fireEvent.press(screen.getByText('Gym alarm'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ params: { link: 'GymPlanEdit', label: 'Gym' } }));
  });

  it('GLOW-GymPlanEdit-13 the alarm id AlarmEdit returns is shown and saved with the plan', async () => {
    ppl();
    const id = await saveAlarm(newAlarm({ label: 'Gym', timeMin: 410 }));
    params.mockReturnValue({ alarmId: id });
    await renderScreen(<GymPlanEdit />);
    expect(screen.getByText(/^6:50\s?[ap]m$/i)).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(useGym.getState().alarmId).toBe(id);
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('GymPlanEdit blocked Save', () => {
  it('GLOW-GymPlanEdit-40 a rest of 5 seconds: Save buzzes, saves nothing and the line is red', async () => {
    ppl();
    await renderScreen(<GymPlanEdit />);
    await fireEvent.changeText(screen.getByLabelText('Default rest'), '5');
    const spy = jest.spyOn(useGym.getState(), 'savePlan');
    spy.mockClear();
    refusedHaptics().notificationAsync.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(spy).not.toHaveBeenCalled();
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Pick 10 to 600 seconds.')).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Default rest'), '60');
    expect(screen.queryByText('Pick 10 to 600 seconds.')).toBeNull();
  });
});
