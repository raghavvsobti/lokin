import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));

import Capsule from '@/app/Capsule';
import Pixels from '@/app/Pixels';
import Roulette from '@/app/Roulette';
import { liveCapsules, useCapsule } from '@/features/capsule/store';
import { useSquad } from '@/features/squad/store';
import { applyDemo } from '@/lib/demo';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

beforeEach(() => { registry.resetAll(); useTestClock('2026-12-14T10:00:00', 'Asia/Dubai'); });

describe('special features', () => {
  it('SPECIAL-Capsule-10 Seal it with nothing written is refused; with a letter it seals for 6 months and hides the words', async () => {
    await renderScreen(<><Capsule /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Seal it'));
    expect(screen.getByText('Write a line or two first.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Your letter'), 'Did you take the trip?');
    await fireEvent.press(screen.getByText('Seal it'));
    const all = liveCapsules(useCapsule.getState());
    expect(all).toHaveLength(1);
    expect(all[0]!.openOn).toBe('2027-06-14');
    expect(screen.getByText('Opens in 6 months')).toBeTruthy();
    expect(screen.queryByText('Did you take the trip?')).toBeNull();
  });

  it('SPECIAL-Capsule-11 a letter whose day has come shows Open it, and opening shows the words', async () => {
    useCapsule.getState().seal('Past me says hi', '2026-12-20');
    useTestClock('2026-12-21T10:00:00', 'Asia/Dubai');
    await renderScreen(<Capsule />);
    await fireEvent.press(screen.getByText('Open it'));
    expect(screen.getByText('Past me says hi')).toBeTruthy();
  });

  it('SPECIAL-Roulette-10 Spin lands on someone from the squad with a line to send and a way to their page', async () => {
    for (const name of ['Asha', 'Kabir', 'Nani']) useSquad.getState().addPerson({ name, rel: 'Friend' });
    await renderScreen(<Roulette />);
    await fireEvent.press(screen.getByText('Spin'));
    expect(screen.getByText('Today it is')).toBeTruthy();
    expect(screen.getByText('Spin again')).toBeTruthy();
    expect(screen.getByText('Copy this')).toBeTruthy();
  });

  it('SPECIAL-Roulette-11 with nobody in the squad it says so', async () => {
    await renderScreen(<Roulette />);
    expect(screen.getByText('Nobody to spin for yet.')).toBeTruthy();
  });

  it('SPECIAL-Pixels-10 the year grid shows the legend for the lens and switches lens', async () => {
    applyDemo(true);
    await renderScreen(<Pixels />);
    expect(screen.getByText('Good')).toBeTruthy();
    await fireEvent.press(screen.getByText('Food'));
    expect(screen.getByText('Mostly healthy')).toBeTruthy();
    expect(screen.getByText('2026')).toBeTruthy();
  });
});
