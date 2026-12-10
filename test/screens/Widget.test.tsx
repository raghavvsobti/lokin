import '@/features/shell/selectors';
import '@/features/pending-stats';
import '@/features/habits/selectors';
import '@/features/water/selectors';

import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { act } from '@testing-library/react-native';

import Widget from '@/app/Widget';
import { useHabits } from '@/features/habits/store';
import { useSquad } from '@/features/squad/store';
import { useWater } from '@/features/water/store';
import { createHabits, missingKeys } from '@/features/shell/starters';
import { possessive } from '@/lib/format';
import { registry } from '@/lib/registry';
import { dayKey, addDays } from '@/lib/time';
import { fireEvent, renderScreen, screen } from '../render';
import { advance, useTestClock } from '../clock';

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useTestClock('2026-12-10T10:00');
});

describe('Widget', () => {
  it('START-Widget-02 says nothing is planned with no habits and shows no Done or 0 of 0', async () => {
    await renderScreen(<Widget />);
    expect(screen.getByText('Nothing planned')).toBeTruthy();
    expect(screen.queryByText('Done')).toBeNull();
    expect(screen.queryByText(/0 of 0/)).toBeNull();
    expect(screen.getByText('Preview. The real widget comes later.')).toBeTruthy();
    expect(screen.getByText('Nothing tonight')).toBeTruthy();
  });

  it('START-Widget-03 says All done and never mentions eating', async () => {
    const [id] = createHabits(missingKeys(['read']), null);
    useHabits.getState().setTarget(1);
    useHabits.getState().tick(id, dayKey(), true);
    await renderScreen(<Widget />);
    expect(screen.getByText('All done')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toContain('You ate');
  });

  it('START-Widget-08 Done ticks the next habit and opens no celebration', async () => {
    const [id] = createHabits(missingKeys(['read']), null);
    await renderScreen(<Widget />);
    await fireEvent.press(screen.getByText('Done'));
    expect(useHabits.getState().ticks.some((t) => t.habitId === id && t.day === dayKey() && t.deletedAt === null)).toBe(true);
    expect(router.push).not.toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Celebrate' }));
  });

  it('START-Widget-09 Done is a button at least 44 high', async () => {
    createHabits(missingKeys(['read']), null);
    await renderScreen(<Widget />);
    const done = screen.getByRole('button', { name: 'Done' });
    const flat = StyleSheet.flatten(done.props.style) as { minHeight?: number; height?: number };
    expect(Math.max(flat.minHeight ?? 0, flat.height ?? 0)).toBeGreaterThanOrEqual(44);
  });

  it('START-Widget-05 glass mode adds one 250 ml glass', async () => {
    useWater.setState({ mode: 'Glass', glass: 250 });
    await renderScreen(<Widget />);
    await fireEvent.press(screen.getByText('1 glass'));
    expect(useWater.getState().entries.filter((e) => e.deletedAt === null).map((e) => e.ml)).toEqual([250]);
  });

  it('START-Widget-12 Done sets and never unticks, even when the habit was ticked a moment ago', async () => {
    const [id] = createHabits(missingKeys(['read']), null);
    await renderScreen(<Widget />);
    const done = screen.getByText('Done');
    const { tickHabit } = require('@/features/habits/actions') as typeof import('@/features/habits/actions');
    tickHabit(id, dayKey(), false);
    await fireEvent.press(done);
    expect(useHabits.getState().ticks.some((t) => t.habitId === id && t.day === dayKey() && t.deletedAt === null)).toBe(true);
  });

  it('START-Widget-10 the next habit follows the clock past midnight', async () => {
    useTestClock('2026-12-10T23:58');
    const [id] = createHabits(missingKeys(['read']), null);
    const { tickHabit } = require('@/features/habits/actions') as typeof import('@/features/habits/actions');
    tickHabit(id, dayKey(), false);
    await renderScreen(<Widget />);
    expect(screen.queryByText('Done')).toBeNull();
    await act(async () => { advance(3 * 60e3); });
    expect(await screen.findByText('Done')).toBeTruthy();
  });

  it('START-Widget-04 a quarter of a 750 ml bottle is 188 ml', async () => {
    useWater.setState({ mode: 'Bottle', bottle: 750 });
    await renderScreen(<Widget />);
    await fireEvent.press(screen.getByText('¼ bottle'));
    expect(useWater.getState().entries.filter((e) => e.deletedAt === null).map((e) => e.ml)).toEqual([188]);
  });

  it('START-Widget-06 names the first birthday and counts the rest', async () => {
    const tomorrow = addDays(dayKey(), 1).split('-').map(Number);
    const person = (name: string) => ({ name, rel: 'Friend', birthday: { d: tomorrow[2], m: tomorrow[1] - 1 }, everyDays: null }) as never;
    for (const n of ['Maya', 'Sam', 'Ali']) useSquad.getState().addPerson(person(n));
    await renderScreen(<Widget />);
    expect(screen.getByText(/^(Maya|Sam|Ali)'s birthday and 2 more$/)).toBeTruthy();
  });

  it('START-Widget-07 possessive of a name ending in s', () => {
    expect(possessive('Charles')).toBe("Charles'");
  });
});
