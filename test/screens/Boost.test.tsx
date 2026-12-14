import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));
import * as router from 'expo-router';

import Boost from '@/app/Boost';
import { LINES } from '@/features/boost/logic';
import { useBoost } from '@/features/boost/store';
import { planPreview } from '@/lib/notify';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-13T08:00:00', 'Asia/Dubai');
  (router.useLocalSearchParams as jest.Mock).mockReturnValue({});
});

describe('Daily boost', () => {
  it('GROW-Boost-10 a tapped ping opens on its own line, and Another one swaps it', async () => {
    (router.useLocalSearchParams as jest.Mock).mockReturnValue({ line: '4' });
    await renderScreen(<Boost />);
    expect(screen.getByText(LINES[4]!)).toBeTruthy();
    await fireEvent.press(screen.getByText('Another one'));
    expect(screen.queryByText(LINES[4]!)).toBeNull();
  });

  it('GROW-Boost-11 on by default: two pings today; 4 a day makes four; off makes none', async () => {
    const today = () => planPreview(Date.now()).filter((o) => o.key.startsWith('boost:2026-12-13'));
    expect(today()).toHaveLength(2);
    await renderScreen(<Boost />);
    await fireEvent.press(screen.getByText('4 a day'));
    expect(useBoost.getState().perDay).toBe(4);
    expect(today()).toHaveLength(4);
    await fireEvent.press(screen.getByText('Send me a boost'));
    expect(today()).toHaveLength(0);
  });

  it('GROW-Boost-12 the settings say when the next boost lands, and nothing when it is off', async () => {
    await renderScreen(<Boost />);
    expect(screen.getByText(/^Next boost: today around \d{1,2}:\d{2} [ap]m\.$/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Send me a boost'));
    expect(screen.queryByText(/^Next boost:/)).toBeNull();
  });
});
