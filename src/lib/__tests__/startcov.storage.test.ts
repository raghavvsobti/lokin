import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

type Handler = (s: string) => void;
let appHandler: Handler | null = null;
jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, h: Handler) => {
  appHandler = h;
  return { remove: jest.fn() };
}) as never);

// Loaded after the AppState spy so the module's listener is captured.
const { storage } = require('../storage') as typeof import('../storage');

describe('Saved store writes', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  it('START-Store-08 five writes within 100 ms reach AsyncStorage as one write', async () => {
    const spy = jest.spyOn(AsyncStorage, 'setItem');
    for (let i = 1; i <= 5; i += 1) {
      await storage.set('lokin.habits', `{"n":${i}}`);
      jest.advanceTimersByTime(20);
    }
    await jest.advanceTimersByTimeAsync(400);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('lokin.habits', '{"n":5}');
  });

  it('START-Store-09 a pending write is flushed at once when the app goes to the background', async () => {
    const spy = jest.spyOn(AsyncStorage, 'setItem');
    await storage.set('lokin.notes', '{"n":1}');
    expect(spy).not.toHaveBeenCalled();
    appHandler?.('background');
    await jest.advanceTimersByTimeAsync(0);
    expect(spy).toHaveBeenCalledWith('lokin.notes', '{"n":1}');
    expect(await AsyncStorage.getItem('lokin.notes')).toBe('{"n":1}');
  });
});
