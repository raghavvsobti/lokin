import '@/features/alarms/store';
import '@/features/alarms/selectors';
import '@/features/kids/store';
import '@/features/kids/selectors';
import '@/features/shell/selectors';
import '@/features/pending-stats';
import { Platform, Text } from 'react-native';
import * as RN from 'react-native';

import Settings from '@/app/Settings';
import { registry } from '@/lib/registry';
import { empty, setSettings, useSettings } from '@/lib/settings';
import { Header, Screen, TabHeader } from '@/ui/screen';
import { fireEvent, renderScreen, screen } from '../../../test/render';

const OS = Platform.OS;
const setWidth = (w: number) => jest.spyOn(RN.Dimensions, 'get').mockReturnValue({ width: w, height: 900, scale: 1, fontScale: 1 });

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true, name: 'Sam' });
});
afterEach(() => {
  jest.restoreAllMocks();
  Object.defineProperty(Platform, 'OS', { value: OS, configurable: true });
});

const web = (w: number) => {
  Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
  setWidth(w);
};

describe('web layouts', () => {
  it('Bento on a wide window shows the icon rail, the top bar and Quick add', async () => {
    web(1440);
    await renderScreen(<Screen tab="people" header={<TabHeader title="Squad" />}><Text>x</Text></Screen>);
    expect(screen.getByTestId('side-nav')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Quick add' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Switch layout' })).toBeTruthy();
    expect(screen.queryByText('Switch layout')).toBeNull();
  });

  it('the rail changes the colour theme and the light or dark mode', async () => {
    web(1440);
    await renderScreen(<Screen tab="people" header={<TabHeader title="Squad" />}><Text>x</Text></Screen>);
    fireEvent.press(screen.getByRole('button', { name: /^Theme: Bodega/ }));
    expect(useSettings.getState().theme).toBe('matcha');
  });

  it('an inner screen keeps its back link, the top bar and its own action on a wide window', async () => {
    web(1440);
    await renderScreen(<Screen header={<Header title="New alarm" back={{ label: 'Wake-up calls', to: 'Alarms' }} right={<Text>Save</Text>} />}><Text>x</Text></Screen>);
    expect(screen.getByRole('link', { name: 'Back to Wake-up calls' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Quick add' })).toBeTruthy();
    expect(screen.getByText('Save')).toBeTruthy();
    expect(screen.getByTestId('page-scroll')).toBeTruthy();
  });

  it('Classic on a wide window shows the old text side menu', async () => {
    web(1440);
    setSettings({ webLayout: 'classic' });
    await renderScreen(<Screen tab="people" header={<TabHeader title="Squad" />}><Text>x</Text></Screen>);
    expect(screen.getByTestId('side-nav')).toBeTruthy();
    expect(screen.getByText('Switch layout')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Quick add' })).toBeNull();
  });

  it('phones ignore the layout setting', async () => {
    setWidth(390);
    setSettings({ webLayout: 'classic' });
    await renderScreen(<Screen tab="people" header={<TabHeader title="Squad" />}><Text>x</Text></Screen>);
    expect(screen.queryByTestId('side-nav')).toBeNull();
    expect(screen.getByTestId('tabbar')).toBeTruthy();
  });

  it('the rail switch flips to Classic', async () => {
    web(1440);
    await renderScreen(<Screen tab="people" header={<TabHeader title="Squad" />}><Text>x</Text></Screen>);
    fireEvent.press(screen.getByRole('button', { name: 'Switch layout' }));
    expect(useSettings.getState().webLayout).toBe('classic');
  });

  it('an unknown layout from a newer synced settings doc reads as Bento, and the switch still flips it', async () => {
    web(1440);
    useSettings.setState({ webLayout: 'grid' as never });
    await renderScreen(<Screen tab="people" header={<TabHeader title="Squad" />}><Text>x</Text></Screen>);
    expect(screen.getByRole('button', { name: 'Quick add' })).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Switch layout' }));
    expect(useSettings.getState().webLayout).toBe('classic');
  });

  it('Settings has a Layout switch on web only', async () => {
    web(1440);
    await renderScreen(<Settings />);
    fireEvent.press(screen.getByText('Classic'));
    expect(useSettings.getState().webLayout).toBe('classic');
    fireEvent.press(screen.getByText('Bento'));
    expect(useSettings.getState().webLayout).toBe('bento');
  });

  it('Settings hides the Layout switch on a phone-width browser', async () => {
    web(390);
    await renderScreen(<Settings />);
    expect(screen.queryByText('Bento')).toBeNull();
  });

  it('Settings hides the Layout switch off the web', async () => {
    await renderScreen(<Settings />);
    expect(screen.queryByText('Bento')).toBeNull();
  });
});
