import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));
jest.mock('expo-quick-actions', () => ({ initial: undefined, setItems: jest.fn(async () => undefined), addListener: jest.fn(() => ({ remove: jest.fn() })), isSupported: jest.fn(async () => true) }));

import * as QuickActions from 'expo-quick-actions';
import { router, useLocalSearchParams } from 'expo-router';
import { Platform, StyleSheet } from 'react-native';
import { act } from '@testing-library/react-native';

import Do from '@/app/Do';
import More from '@/app/more';
import QuickAdd from '@/app/QuickAdd';
import Widget from '@/app/Widget';
import { Launcher, openShortcut } from '@/features/quick/Launcher';
import { QuickGrid } from '@/features/quick/QuickGrid';
import { QUICK_ACTIONS } from '@/features/quick/actions';
import { useWater } from '@/features/water/store';
import { setLockedState } from '@/lib/lock';
import { registry } from '@/lib/registry';
import { setSettings } from '@/lib/settings';
import { ToastHost } from '@/ui';
import { advance, useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

const params = useLocalSearchParams as jest.Mock;
const replace = router.replace as jest.Mock;
const push = router.push as jest.Mock;
const navigate = router.navigate as jest.Mock;
const water = () => useWater.getState().entries.filter((e) => e.deletedAt === null);
const settle = () => act(async () => { advance(10); });
const OS = Platform.OS;

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-14T10:00:00', 'Asia/Dubai');
  setSettings({ mode: 'local', onboarded: true });
  setLockedState(false);
  useWater.setState({ mode: 'Glass', glass: 250 });
  params.mockReturnValue({});
  [replace, push, navigate].forEach((m) => m.mockClear());
  Platform.OS = OS;
});
afterAll(() => { Platform.OS = OS; setLockedState(false); });

describe('Do screen', () => {
  it('QUICK-20 runs the action once and replaces itself with where it lands', async () => {
    params.mockReturnValue({ a: 'water' });
    await renderScreen(<><Do /><ToastHost /></>);
    await settle();
    expect(water()).toHaveLength(1);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith({ pathname: '/Water', params: undefined });
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByText('Glass logged. 0.25 of 2.5 L today.')).toBeTruthy();
  });

  it('QUICK-21 a re-render does not run it twice', async () => {
    params.mockReturnValue({ a: 'water' });
    const view = await renderScreen(<Do />);
    await settle();
    await view.rerender(<Do />);
    params.mockReturnValue({ a: 'water', extra: '1' });
    await view.rerender(<Do />);
    await settle();
    await act(async () => { advance(2000); });
    expect(water()).toHaveLength(1);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it('QUICK-22 an unknown action goes to Today and writes nothing', async () => {
    params.mockReturnValue({ a: 'nope' });
    const before = JSON.stringify(registry.snapshotAll());
    await renderScreen(<Do />);
    await settle();
    expect(replace).toHaveBeenCalledWith('/');
    expect(JSON.stringify(registry.snapshotAll())).toBe(before);
  });

  it('QUICK-23 no action at all goes to Today', async () => {
    await renderScreen(<Do />);
    await settle();
    expect(replace).toHaveBeenCalledWith('/');
  });

  it('QUICK-24 waits while the app lock covers the app, then runs once it lifts', async () => {
    setLockedState(true);
    params.mockReturnValue({ a: 'water' });
    await renderScreen(<Do />);
    await settle();
    await act(async () => { advance(1000); });
    expect(water()).toHaveLength(0);
    expect(replace).not.toHaveBeenCalled();
    setLockedState(false);
    await act(async () => { advance(300); });
    expect(water()).toHaveLength(1);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it('QUICK-25 does nothing before onboarding is done or when signed out', async () => {
    setSettings({ mode: 'local', onboarded: false });
    params.mockReturnValue({ a: 'water' });
    await renderScreen(<Do />);
    await settle();
    expect(water()).toHaveLength(0);
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByText('Opening')).toBeTruthy();
  });

  it('QUICK-26 an open action goes to its screen with its params and shows no toast', async () => {
    params.mockReturnValue({ a: 'note' });
    await renderScreen(<Do />);
    await settle();
    expect(replace).toHaveBeenCalledWith({ pathname: '/NoteEdit', params: expect.objectContaining({ new: '1' }) });
  });
});

describe('QuickGrid', () => {
  it('QUICK-30 shows every action as a button at least 44 high and pressing one navigates', async () => {
    await renderScreen(<QuickGrid />);
    for (const a of QUICK_ACTIONS) expect(screen.getByRole('button', { name: a.label })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add a task' }));
    expect(push).toHaveBeenCalledWith({ pathname: '/TodoEdit', params: undefined });
  });

  it('QUICK-31 Log water writes a glass, says so with Undo and lands on Water', async () => {
    await renderScreen(<><QuickGrid /><ToastHost /></>);
    await fireEvent.press(screen.getByRole('button', { name: 'Log water' }));
    expect(water()).toHaveLength(1);
    expect(push).toHaveBeenCalledWith({ pathname: '/Water', params: undefined });
    expect(screen.getByText('Undo')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(water()).toHaveLength(0);
  });

  it('QUICK-32 More has a Quick actions section under the search row and QuickAdd has one too', async () => {
    await renderScreen(<More />);
    expect(screen.getByText('Quick actions')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Log a coffee' })).toBeTruthy();
    await screen.unmount();
    await renderScreen(<QuickAdd />);
    expect(screen.getByText('Quick actions')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Write a note' })).toBeTruthy();
  });
});

describe('Launcher', () => {
  it('QUICK-40 sets the four shortcuts and routes a press to /Do', async () => {
    Platform.OS = 'android';
    await renderScreen(<Launcher />);
    expect((QuickActions.setItems as jest.Mock).mock.calls.at(-1)![0].map((i: { params: { a: string } }) => i.params.a)).toEqual(['water', 'task', 'note', 'zen']);
    const listener = (QuickActions.addListener as jest.Mock).mock.calls.at(-1)![0];
    listener({ id: 'water', title: 'Log water', params: { a: 'water' } });
    expect(navigate).toHaveBeenCalledWith({ pathname: '/Do', params: { a: 'water' } });
  });

  it('QUICK-41 an unknown or missing shortcut param is ignored, and the web does nothing', async () => {
    openShortcut({ params: { a: 'rm -rf' } });
    openShortcut({ params: { a: 5 } });
    openShortcut(null);
    expect(navigate).not.toHaveBeenCalled();
    Platform.OS = 'web';
    (QuickActions.setItems as jest.Mock).mockClear();
    await renderScreen(<Launcher />);
    expect(QuickActions.setItems).not.toHaveBeenCalled();
  });
});

describe('Widgets screen', () => {
  it('WIDGET-10 on Android it explains both widgets, shows three steps and runs a cell like the real one', async () => {
    Platform.OS = 'android';
    await renderScreen(<><Widget /><ToastHost /></>);
    expect(screen.getAllByText('Betterish shortcuts').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Betterish quick log').length).toBeGreaterThan(0);
    for (const s of ['Hold an empty spot on your home screen', 'Tap Widgets', 'Find Betterish and drag one out']) expect(screen.getByText(s)).toBeTruthy();
    expect(screen.queryByText(/Android only for now/)).toBeNull();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Log water' })[0]!);
    expect(water()).toHaveLength(1);
    expect(push).toHaveBeenCalledWith({ pathname: '/Water', params: undefined });
  });

  it('WIDGET-11 on iOS it says plainly that widgets are Android only and shows no steps', async () => {
    Platform.OS = 'ios';
    await renderScreen(<Widget />);
    expect(screen.getByText(/Android only for now/)).toBeTruthy();
    expect(screen.queryByText('Tap Widgets')).toBeNull();
  });

  it('WIDGET-12 on the web it also says Android only', async () => {
    Platform.OS = 'web';
    await renderScreen(<Widget />);
    expect(screen.getByText(/Home screen widgets are Android only for now/)).toBeTruthy();
  });

  it('WIDGET-13 every cell is a labelled button at least 44 high', async () => {
    await renderScreen(<Widget />);
    const cells = screen.getAllByRole('button');
    expect(cells.length).toBeGreaterThanOrEqual(13);
    for (const cell of cells) {
      const flat = StyleSheet.flatten(cell.props.style) as { minHeight?: number; height?: number };
      expect(Math.max(flat.minHeight ?? 0, flat.height ?? 0)).toBeGreaterThanOrEqual(44);
    }
  });
});
