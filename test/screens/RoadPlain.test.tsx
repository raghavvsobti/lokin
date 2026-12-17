import '@/features';

import { makeHabit } from '@/features/habits/__tests__/helpers';
import { Road, type RoadStop } from '@/features/habits/Road';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { fireEvent, renderScreen, screen } from '../render';

const LONG = 'Call the electricity board about the broken meter';
const stops: RoadStop[] = [
  { h: makeHabit({ id: 'a', name: 'Wake up', time: 360, end: 375 }), phase: 'done', days: 25 },
  { h: makeHabit({ id: 'b', name: LONG, time: 420, end: 480 }), phase: 'now', days: 3, extra: '2 of 3 steps' },
  { h: makeHabit({ id: 'c', name: 'Read', time: 1290, end: 1320 }), phase: 'later', days: 6 },
];
const props = (over = {}) => ({ stops, nowMin: 440, traveler: 'car' as const, mark: 'check' as const, onTick: jest.fn(), onOpen: jest.fn(), onTraveler: jest.fn(), ...over });

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
});

describe('professional themes draw the day as a plain timeline', () => {
  it('PRO-ROAD-01 Slate shows the timeline with every stop, the whole name and one Tick it', async () => {
    useSettings.setState({ ...empty(), mode: 'local', onboarded: true, theme: 'slate' });
    const p = props();
    await renderScreen(<Road {...p} />);
    expect(screen.getByTestId('road-plain')).toBeTruthy();
    expect(screen.getByText('1 of 3 done')).toBeTruthy();
    expect(screen.getByText(LONG)).toBeTruthy();
    expect(screen.getByText('25 day streak')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: `Mark ${LONG} done` }));
    expect(p.onTick).toHaveBeenCalledWith('b');
    expect(screen.getAllByText('Tick it')).toHaveLength(1);
    fireEvent.press(screen.getByRole('button', { name: /^Read,/ }));
    expect(p.onOpen).toHaveBeenCalledWith('c');
  });

  it('PRO-ROAD-02 Bodega keeps the drawn road', async () => {
    useSettings.setState({ ...empty(), mode: 'local', onboarded: true, theme: 'bodega' });
    await renderScreen(<Road {...props()} />);
    expect(screen.queryByTestId('road-plain')).toBeNull();
  });
});
