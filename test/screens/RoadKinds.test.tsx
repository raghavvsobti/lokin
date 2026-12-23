import '@/features';
import { fireEvent, screen } from '@testing-library/react-native';

import { makeHabit } from '@/features/habits/__tests__/helpers';
import { empty as lookEmpty, TRAVELERS, useGrindLook } from '@/features/habits/look';
import { Road, type RoadStop } from '@/features/habits/Road';
import { stopExtra } from '@/features/habits/stops';
import { renderScreen } from '../render';

const stops: RoadStop[] = [
  { h: makeHabit({ id: 'a', name: 'Car inside & Feed birds', time: 475, end: 485 }), phase: 'done', days: 9, extra: 'Note' },
  { h: makeHabit({ id: 'b', name: 'Call Mom', time: 590, end: 610 }), phase: 'now', days: 9 },
  { h: makeHabit({ id: 'c', name: 'Back home', time: 1110, end: 1155 }), phase: 'next', days: 3 },
];
const props = () => ({ stops, nowMin: 605, traveler: 'car' as const, mark: 'star' as const, onTick: jest.fn(), onOpen: jest.fn(), onHold: jest.fn(), onTraveler: jest.fn() });

beforeEach(() => useGrindLook.setState(lookEmpty()));

describe.each([['full', 'road-full'], ['side', null], ['bands', 'road-bands']] as const)('the %s road', (road, id) => {
  it('GRIND-Kind-01 shows every stop, ticks, opens and says where the day stands', async () => {
    useGrindLook.setState({ road });
    const p = props();
    await renderScreen(<Road {...p} />);
    for (const t of ['road-full', 'road-bands']) expect(!!screen.queryByTestId(t)).toBe(t === id);
    for (const s of stops) expect(screen.getByText(s.h.name)).toBeTruthy();
    expect(screen.getByText('Ends in 5 min')).toBeTruthy();
    expect(screen.getByText(/^In 8 h 25 min/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Tick Back home'));
    await fireEvent.press(screen.getByLabelText('Untick Car inside & Feed birds'));
    expect(p.onTick.mock.calls).toEqual([['c'], ['a']]);
    await fireEvent.press(screen.getByLabelText(/^Call Mom, /));
    expect(p.onOpen).toHaveBeenCalledWith('b');
    await fireEvent(screen.getByLabelText(/^Call Mom, /), 'longPress');
    expect(p.onHold).toHaveBeenCalledWith('b');
    await fireEvent.press(screen.getByLabelText('Now 10:05 am'));
    expect(p.onTraveler).toHaveBeenCalled();
  });

  it('GRIND-Kind-02 draws every traveler and every bought sky', async () => {
    for (const traveler of TRAVELERS) for (const sky of [null, 'sky:aurora', 'sky:rain', 'sky:city']) {
      useGrindLook.setState({ road, sky });
      const r = await renderScreen(<Road {...props()} traveler={traveler} />);
      expect(screen.getByLabelText('Now 10:05 am')).toBeTruthy();
      await r.unmount();
    }
  });
});

it('GRIND-Kind-03 a done stop never says 0 of 12 steps', () => {
  const steps = { a: [{ id: '1', text: 'x' }, { id: '2', text: 'y' }] };
  const d = { steps, notes: { a: 'hi' }, checks: {} } as never;
  expect(stopExtra(d, 'a', '2026-12-10' as never, false)).toBe('0 of 2 steps. Note');
  expect(stopExtra(d, 'a', '2026-12-10' as never, true)).toBe('Note');
});
