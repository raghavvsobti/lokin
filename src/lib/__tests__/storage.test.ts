import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

let mockNow = 1000;
jest.mock('../time', () => ({ now: () => mockNow }));

type Handler = (s: string) => void;
let appHandler: Handler | null = null;
jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, h: Handler) => {
  appHandler = h;
  return { remove: jest.fn() };
}) as never);

// Loaded after the AppState spy so the module's listener is captured.
const { onStorageError, storage } = require('../storage') as typeof import('../storage');

const realSetItem = jest.mocked(AsyncStorage.setItem).getMockImplementation() as (k: string, v: string) => Promise<void>;

describe('storage', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    await AsyncStorage.clear();
    jest.clearAllMocks();
    mockNow = 1000;
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.mocked(AsyncStorage.setItem).mockImplementation(realSetItem);
  });

  it('FOUND-Storage-01 debounces five sets on one key into one write', async () => {
    const spy = jest.spyOn(AsyncStorage, 'setItem');
    for (let i = 1; i <= 5; i++) {
      await storage.set('k', `v${i}`);
      jest.advanceTimersByTime(20);
    }
    expect(spy).not.toHaveBeenCalled();
    expect(await storage.get('k')).toBe('v5');
    await jest.advanceTimersByTimeAsync(400);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('k', 'v5');
  });

  it('FOUND-Storage-02 writes at once when the app goes to the background', async () => {
    const spy = jest.spyOn(AsyncStorage, 'setItem');
    await storage.set('k', 'now');
    expect(spy).not.toHaveBeenCalled();
    expect(appHandler).not.toBeNull();
    appHandler?.('background');
    await jest.advanceTimersByTimeAsync(0);
    expect(spy).toHaveBeenCalledWith('k', 'now');
  });

  it('FOUND-Storage-03 tells the error listener once per key per minute', async () => {
    jest.mocked(AsyncStorage.setItem).mockRejectedValue(new Error('full'));
    const fn = jest.fn();
    const off = onStorageError(fn);
    await storage.set('k', 'a');
    await jest.advanceTimersByTimeAsync(400);
    mockNow += 10_000;
    await storage.set('k', 'b');
    await jest.advanceTimersByTimeAsync(400);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0]).toBe('k');
    mockNow += 61_000;
    await storage.set('k', 'c');
    await jest.advanceTimersByTimeAsync(400);
    expect(fn).toHaveBeenCalledTimes(2);
    off();
  });

  it('remove cancels a pending write and keys lists pending and stored keys', async () => {
    await AsyncStorage.setItem('lokin.a', '1');
    await storage.set('lokin.b', '2');
    expect((await storage.keys('lokin.')).sort()).toEqual(['lokin.a', 'lokin.b']);
    await storage.remove('lokin.b');
    await storage.flush();
    expect(await AsyncStorage.getItem('lokin.b')).toBeNull();
    expect(await storage.get('lokin.b')).toBeNull();
  });

  it('flush writes every pending value now', async () => {
    await storage.set('x', '1');
    await storage.set('y', '2');
    await storage.flush();
    expect(await AsyncStorage.getItem('x')).toBe('1');
    expect(await AsyncStorage.getItem('y')).toBe('2');
  });
});
