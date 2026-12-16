import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));

import * as RN from 'react-native';

import Brain from '@/app/brain';
import Glow from '@/app/glow';
import More from '@/app/more';
import Squad from '@/app/squad';
import Things from '@/app/stash';
import { useSquad } from '@/features/squad/store';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { useTestClock } from '../clock';
import { renderScreen, screen } from '../render';

const OS = RN.Platform.OS;
let width = 1440;
beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-14T10:00:00', 'Asia/Dubai');
  RN.Platform.OS = 'web';
  useSquad.getState().addPerson({ name: 'Asha Rao', rel: 'Friend' } as never);
});
const WIN = RN.Dimensions.get('window');
afterEach(() => { RN.Platform.OS = OS; RN.Dimensions.set({ window: WIN }); width = 1440; });
const setWidth = () => RN.Dimensions.set({ window: { ...WIN, width, height: 900 } });

const SCREENS: [string, () => React.ReactElement][] = [['Squad', () => <Squad />], ['Glow', () => <Glow />], ['Brain', () => <Brain />], ['Stash', () => <Things />], ['More', () => <More />]];

describe.each(SCREENS)('%s on the web', (_name, ui) => {
  it('Bento on a wide window arranges tiles in a bento grid', async () => {
    useSettings.setState({ webLayout: 'bento' });
    setWidth();
    await renderScreen(ui());
    expect(screen.queryByTestId('bento')).toBeTruthy();
  });
  it('Classic on a wide window keeps the old single column', async () => {
    useSettings.setState({ webLayout: 'classic' });
    setWidth();
    await renderScreen(ui());
    expect(screen.queryByTestId('bento')).toBeNull();
  });
  it('a phone-width window keeps the old layout', async () => {
    width = 390;
    useSettings.setState({ webLayout: 'bento' });
    setWidth();
    await renderScreen(ui());
    expect(screen.queryByTestId('bento')).toBeNull();
  });
});
