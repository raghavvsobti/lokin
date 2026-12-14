import '@/features/shell/selectors';
import '@/features/pending-stats';

import QuickAdd from '@/app/QuickAdd';
import { slotNow, useGlow } from '@/features/glow/store';
import { useHabits } from '@/features/habits/store';
import { createHabits, missingKeys } from '@/features/shell/starters';
import { useSquad } from '@/features/squad/store';
import { useTasks } from '@/features/tasks/store';
import { useNotes } from '@/features/notes/store';
import { useWater } from '@/features/water/store';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const notif = jest.requireMock('expo-notifications') as { getPermissionsAsync: jest.Mock };
const person = (name: string) => useSquad.getState().addPerson({ name, rel: 'Friend', everyDays: null } as never);
const type = async (t: string) => fireEvent.changeText(screen.getByLabelText('What happened?'), t);
const water = () => useWater.getState().entries.filter((e) => e.deletedAt === null).reduce((n, e) => n + e.ml, 0);

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true });
  useTestClock('2026-12-10T13:00');
});

describe('QuickAdd', () => {
  it('START-QuickAdd-02 refuses more than 3 L, says why and saves nothing', async () => {
    await renderScreen(<QuickAdd />);
    await type('drank 99999 ml');
    expect(screen.getByText('That is a lot. Max 3 L at a time.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(water()).toBe(0);
    expect(screen.getByText('That is a lot. Max 3 L at a time.')).toBeTruthy();
  });

  it('START-QuickAdd-04 says a time that does not exist cannot be used', async () => {
    await renderScreen(<QuickAdd />);
    await type('remind me to call mum at 25');
    expect(screen.getByText('That time does not exist.')).toBeTruthy();
  });

  it('START-QuickAdd-07 saves the reminder and says pings are off when notifications are denied', async () => {
    notif.getPermissionsAsync.mockResolvedValue({ granted: false, status: 'denied', canAskAgain: true });
    await renderScreen(<><QuickAdd /><ToastHost /></>);
    await type('remind me to call mum at 5 pm');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved. Pings are off, so it will not ring.')).toBeTruthy();
    expect(useTasks.getState().reminders).toHaveLength(1);
    expect(useTasks.getState().reminders[0]).toMatchObject({ title: 'Call mum', time: 1020 });
    notif.getPermissionsAsync.mockImplementation(async () => ({ granted: true, status: 'granted', canAskAgain: true }));
  });

  it('START-QuickAdd-08 says there is no such person and offers to add them', async () => {
    await renderScreen(<QuickAdd />);
    await type('spoke to Sam');
    expect(screen.getByText('Notes (no Sam in Squad)')).toBeTruthy();
    expect(screen.getByText('Add Sam to Squad')).toBeTruthy();
  });

  it('START-QuickAdd-09 asks which Sam when there are two', async () => {
    person('Sam Lee');
    person('Sam Roy');
    await renderScreen(<QuickAdd />);
    await type('spoke to Sam');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Which Sam?')).toBeTruthy();
    expect(screen.getByText('Sam Roy')).toBeTruthy();
  });

  it('START-QuickAdd-10 says the food replaces the meal in this slot', async () => {
    useGlow.getState().setMeal(slotNow().slot, { place: 'Eating in', food: 'Dal' });
    await renderScreen(<QuickAdd />);
    await type('ate out, pizza');
    expect(screen.getByText('Food, replaces lunch')).toBeTruthy();
  });

  it('START-QuickAdd-11 Undo puts the water back', async () => {
    await renderScreen(<><QuickAdd /><ToastHost /></>);
    await type('drank 500 ml');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(water()).toBe(500);
    await fireEvent.press(await screen.findByText('Undo'));
    expect(water()).toBe(0);
  });

  it('START-QuickAdd-12 Undo removes a saved reminder', async () => {
    await renderScreen(<><QuickAdd /><ToastHost /></>);
    await type('remind me to stretch in 30 minutes');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(useTasks.getState().reminders).toHaveLength(1));
    const id = useTasks.getState().reminders[0].id;
    require('@/features/alarms/planners');
    const { planPreview } = require('@/lib/notify') as typeof import('@/lib/notify');
    expect(planPreview().some((p) => p.key.startsWith(`task:${id}:`))).toBe(true);
    await fireEvent.press(await screen.findByText('Undo'));
    expect(useTasks.getState().reminders.filter((r) => r.deletedAt === null)).toHaveLength(0);
    expect(planPreview().some((p) => p.key.startsWith(`task:${id}:`))).toBe(false);
  });

  it('START-QuickAdd-13 shows no name from the artboard on a fresh phone', async () => {
    await renderScreen(<QuickAdd />);
    expect(JSON.stringify(screen.toJSON())).not.toContain('Asha');
    expect(screen.getByText('spoke to [name]')).toBeTruthy();
  });

  it('START-QuickAdd-14 offers a chip for a person who exists', async () => {
    person('Mum');
    await renderScreen(<QuickAdd />);
    expect(screen.getByText('spoke to Mum')).toBeTruthy();
  });

  it('START-QuickAdd-15 the keyboard Done key saves', async () => {
    await renderScreen(<QuickAdd />);
    await type('buy milk');
    await fireEvent(screen.getByLabelText('What happened?'), 'submitEditing');
    await waitFor(() => expect(screen.getByLabelText('What happened?').props.value).toBe(''));
  });

  it('START-QuickAdd-01 "gym done" on a habit already ticked today keeps it ticked and says so', async () => {
    const [id] = createHabits(missingKeys(['gym']), null);
    const { tickHabit } = require('@/features/habits/actions') as typeof import('@/features/habits/actions');
    const { stat } = require('@/lib/stats') as typeof import('@/lib/stats');
    require('@/features/habits/selectors');
    tickHabit(id, undefined, false);
    await renderScreen(<><QuickAdd /><ToastHost /></>);
    await type('gym done');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Gym is already done today.')).toBeTruthy();
    expect(stat('habits.onDate', { day: '2026-12-10', habit: id })).toBe(true);
  });

  it('START-QuickAdd-01 "buy milk" goes to the shopping list marked as a quick add', async () => {
    await renderScreen(<QuickAdd />);
    await type('buy milk');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    const { useLists } = require('@/features/lists/store') as typeof import('@/features/lists/store');
    await waitFor(() => expect(useLists.getState().shop.find((i: { name: string }) => i.name === 'Milk')).toMatchObject({ source: 'quick' }));
  });

  it('START-QuickAdd-06 a saved reminder reaches the notify engine at the parsed time', async () => {
    require('@/features/alarms/planners');
    const { planPreview } = require('@/lib/notify') as typeof import('@/lib/notify');
    await renderScreen(<QuickAdd />);
    await type('remind me to call mum at 5 pm');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(useTasks.getState().reminders).toHaveLength(1));
    const id = useTasks.getState().reminders[0].id;
    const hit = planPreview().find((p) => p.key.startsWith(`task:${id}:`));
    expect(hit).toBeTruthy();
    expect(new Date(hit!.at).getHours() * 60 + new Date(hit!.at).getMinutes()).toBe(1020);
  });

  it('START-QuickAdd-16 does not match a habit on one letter', async () => {
    createHabits(missingKeys(['gym']), null);
    await renderScreen(<QuickAdd />);
    await type('g done');
    expect(screen.getByText('Notes (no habit called g)')).toBeTruthy();
    expect(useHabits.getState().habits).toHaveLength(1);
  });

  it('START-QuickAdd-18 keeps the text and says so when a store refuses', async () => {
    const spy = jest.spyOn(useNotes.getState(), 'add').mockImplementation(() => { throw new Error('full'); });
    useNotes.setState({ create: spy } as never);
    await renderScreen(<QuickAdd />);
    await type('hello there');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Could not save. Try again.')).toBeTruthy();
    expect(screen.getByLabelText('What happened?').props.value).toBe('hello there');
  });

  it('START-QuickAdd-19 announces the goes-to line as a live region', async () => {
    await renderScreen(<QuickAdd />);
    await type('buy milk');
    expect(screen.getByText('Shopping, Milk').props.accessibilityLiveRegion).toBe('polite');
  });

  it('says "Type it. We file it." and promises no voice', async () => {
    await renderScreen(<QuickAdd />);
    expect(screen.getByText('Type it. We file it.')).toBeTruthy();
    expect(screen.queryByText(/say it/i)).toBeNull();
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('QuickAdd blocked Save', () => {
  it('START-QuickAdd-41 a plain phrase offers Save as a task, which files a task and no note', async () => {
    await renderScreen(<><QuickAdd /><ToastHost /></>);
    expect(screen.queryByText('Save as a task')).toBeNull();
    await type('call the plumber');
    await fireEvent.press(screen.getByText('Save as a task'));
    expect(useTasks.getState().todos.map((t) => t.title)).toEqual(['call the plumber']);
    expect(useNotes.getState().notes.filter((n) => n.deletedAt === null)).toHaveLength(0);
    expect(screen.getByText('Added to Tasks.')).toBeTruthy();
  });

  it('START-QuickAdd-42 a phrase that already has a home (water) does not offer Save as a task', async () => {
    await renderScreen(<QuickAdd />);
    await type('drank 500 ml');
    expect(screen.queryByText('Save as a task')).toBeNull();
  });

  it('START-QuickAdd-40 nothing typed: Save buzzes, files nothing and shows Type something first in red', async () => {
    await renderScreen(<QuickAdd />);
    expect(screen.queryByText('Type something first.')).toBeNull();
    refusedHaptics().notificationAsync.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Type something first.')).toBe(true);
    expect(water()).toBe(0);
    await type('drank 500 ml');
    expect(screen.queryByText('Type something first.')).toBeNull();
  });
});
