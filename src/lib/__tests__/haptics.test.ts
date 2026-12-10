import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { useSettings } from '../settings';
import { haptic } from '../haptics';

const settings = useSettings as unknown as { setState(p: { haptics: boolean }): void };
const METHODS = ['tap', 'select', 'success', 'warning', 'error'] as const;
const tick = () => new Promise<void>((resolve) => setImmediate(() => resolve()));
const calls = () => [Haptics.impactAsync, Haptics.selectionAsync, Haptics.notificationAsync].map((f) => (f as jest.Mock).mock.calls.length);

beforeEach(() => {
  settings.setState({ haptics: true });
  [Haptics.impactAsync, Haptics.selectionAsync, Haptics.notificationAsync].forEach((f) => (f as jest.Mock).mockReset());
});
afterEach(() => { jest.restoreAllMocks(); settings.setState({ haptics: true }); });

describe('FOUND-Haptics', () => {
  it('FOUND-Haptics-01 success is one success notification', () => {
    haptic.success();
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
    expect(calls()).toEqual([0, 0, 1]);
  });
  it('FOUND-Haptics-02 nothing fires when haptics are off', () => {
    settings.setState({ haptics: false });
    METHODS.forEach((m) => haptic[m]());
    expect(calls()).toEqual([0, 0, 0]);
  });
  it('FOUND-Haptics-03 a rejected or throwing haptic never reaches the caller', async () => {
    const seen: unknown[] = [];
    const onRejection = (e: unknown) => seen.push(e);
    process.on('unhandledRejection', onRejection);
    try {
      (Haptics.impactAsync as jest.Mock).mockRejectedValue(new Error('no motor'));
      (Haptics.selectionAsync as jest.Mock).mockImplementation(() => { throw new Error('module missing'); });
      (Haptics.notificationAsync as jest.Mock).mockRejectedValue(new Error('no motor'));
      expect(haptic.tap()).toBeUndefined();
      expect(() => haptic.select()).not.toThrow();
      expect(() => haptic.error()).not.toThrow();
      await tick();
      await tick();
    } finally {
      process.off('unhandledRejection', onRejection);
    }
    expect(seen).toEqual([]);
  });
  it('FOUND-Haptics-04 each method maps to its feedback', () => {
    haptic.tap();
    haptic.select();
    haptic.warning();
    haptic.error();
    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
    expect(calls()).toEqual([1, 1, 2]);
    expect((Haptics.notificationAsync as jest.Mock).mock.calls.map((c) => c[0])).toEqual(['warning', 'error']);
  });
  it('FOUND-Haptics-05 the web does nothing', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    METHODS.forEach((m) => haptic[m]());
    expect(calls()).toEqual([0, 0, 0]);
  });
  it('FOUND-Haptics-06 a settings store without the flag still buzzes', () => {
    useSettings.setState({ haptics: undefined } as never);
    haptic.tap();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });
});
