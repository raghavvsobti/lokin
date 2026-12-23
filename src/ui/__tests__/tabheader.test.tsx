import '@/features/shell/selectors';
import '@/features/pending-stats';
import '@/features/alarms/store';
import '@/features/alarms/selectors';
import '@/features/kids/store';
import '@/features/kids/selectors';
import { act } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Keyboard, StyleSheet, Text } from 'react-native';

import { inboxAdd, useInbox } from '@/lib/inbox';
import { initialOf } from '@/lib/format';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import Settings from '@/app/Settings';
import { Screen, TabBar, TabHeader } from '@/ui/screen';
import { fireEvent, renderScreen, screen } from '../../../test/render';

const push = (n: number) => {
  for (let i = 0; i < n; i++) inboxAdd({ key: `app:${i}`, fireAt: i * 600_000, kind: 'water', title: `T${i}`, body: '', to: 'Water', source: 'app' });
};

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true, name: 'Sam' });
  useInbox.setState({ items: [] });
  jest.clearAllMocks();
});

describe('TabHeader', () => {
  it('UI-TabHeader-01 logo, bell and profile are buttons screen readers can name', async () => {
    await renderScreen(<TabHeader title="Today" sub={<Text>sub</Text>} />);
    expect(screen.getByRole('button', { name: 'Betterish home' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Notifications/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Profile and settings' })).toBeTruthy();
  });

  it('START-TabHeader-14 the logo opens Today', async () => {
    await renderScreen(<TabHeader title="Squad" />);
    fireEvent.press(screen.getByRole('button', { name: 'Betterish home' }));
    expect(router.navigate).toHaveBeenCalledWith('/');
  });

  it('START-TabHeader-01 the avatar shows a whole emoji', async () => {
    expect(initialOf('🙂 Sam')).toBe('🙂');
    useSettings.setState({ name: '🙂 Sam' });
    await renderScreen(<TabHeader title="Today" />);
    expect(screen.getByText('🙂')).toBeTruthy();
  });

  it('START-TabHeader-02 an empty name shows the person glyph, not an empty circle', async () => {
    expect(initialOf('')).toBeNull();
    useSettings.setState({ name: '' });
    await renderScreen(<TabHeader title="Today" />);
    expect(screen.getByTestId('avatar-glyph')).toBeTruthy();
  });

  it('START-TabHeader-03 caps the badge at 99+ and says the real count', async () => {
    push(120);
    await renderScreen(<TabHeader title="Today" />);
    expect(screen.getByText('99+')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Notifications, 120 new' })).toBeTruthy();
  });

  it('START-TabHeader-04 and 05 with nothing unread the bell has no badge and a plain label', async () => {
    await renderScreen(<TabHeader title="Today" />);
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeTruthy();
    expect(screen.queryByTestId('bell-badge')).toBeNull();
  });

  it('START-TabHeader-11 reads the title before the bell and the avatar', async () => {
    await renderScreen(<TabHeader title="Today" />);
    const json = JSON.stringify(screen.toJSON());
    expect(json.indexOf('"Today"')).toBeLessThan(json.indexOf('Notifications'));
    expect(json.indexOf('Notifications')).toBeLessThan(json.indexOf('Profile and settings'));
    expect(screen.getByRole('header', { name: 'Today' })).toBeTruthy();
  });
});

describe('TabBar', () => {
  it('START-TabHeader-06 labels are 12 or larger and say their place', async () => {
    await renderScreen(<TabBar active="today" />);
    const tab = screen.getByRole('tab', { name: 'Today, tab 1 of 6' });
    expect(tab.props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole('tab', { name: 'Stash, tab 5 of 6' })).toBeTruthy();
    const size = (StyleSheet.flatten(screen.getByText('Squad').props.style) as { fontSize: number }).fontSize;
    expect(size).toBeGreaterThanOrEqual(12);
  });

  it('START-TabHeader-07 hides while the keyboard is open', async () => {
    const subs: Record<string, () => void> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((ev: string, fn: () => void) => {
      subs[ev] = fn;
      return { remove: jest.fn() };
    }) as never);
    await renderScreen(<TabBar active="today" />);
    expect(screen.queryByTestId('tabbar')).toBeTruthy();
    await act(async () => subs.keyboardDidShow());
    expect(screen.queryByTestId('tabbar')).toBeNull();
    await act(async () => subs.keyboardDidHide());
    expect(screen.queryByTestId('tabbar')).toBeTruthy();
  });

  it('START-TabHeader-08 and START-Settings-17 Settings has no tab bar and goes back to Today', async () => {
    await renderScreen(<Settings />);
    expect(screen.queryByTestId('tabbar')).toBeNull();
    expect(screen.getByRole('link', { name: 'Back to Today' })).toBeTruthy();
  });

  it('START-TabHeader-09 a tab owner with news shows a dot and says so', async () => {
    const { registerStats, defineStat } = require('@/lib/stats') as typeof import('@/lib/stats');
    void registerStats; void defineStat;
    const stats = require('@/lib/stats') as typeof import('@/lib/stats');
    const spy = jest.spyOn(stats, 'useStat').mockImplementation(((id: string) => (id === 'shell.tabDots' ? { squad: true, glow: false, brain: false, stash: false } : null)) as never);
    await renderScreen(<TabBar active="today" />);
    expect(screen.getByRole('tab', { name: 'Squad, tab 2 of 6, has updates' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Glow, tab 3 of 6' })).toBeTruthy();
    spy.mockRestore();
  });

  it('START-TabHeader-10 the bar is at most 520 wide', async () => {
    await renderScreen(<TabBar active="today" />);
    const bar = StyleSheet.flatten(screen.getByTestId('tabbar').props.style) as { maxWidth?: number };
    expect(bar.maxWidth).toBe(520);
  });

  it('START-TabHeader-12 a tap opens the tab root', async () => {
    await renderScreen(<Screen tab="today"><Text>x</Text></Screen>);
    await fireEvent.press(screen.getByRole('tab', { name: /^Squad/ }));
    expect(router.navigate).toHaveBeenCalledWith('/squad');
  });
});
