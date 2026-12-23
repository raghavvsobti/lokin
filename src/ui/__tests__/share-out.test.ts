/** WEB-Share-01: a Share button always does something. */
import { Platform, Share } from 'react-native';

const copied: string[] = [];
const toasts: string[] = [];
jest.mock('expo-clipboard', () => ({ setStringAsync: (s: string) => { copied.push(s); return Promise.resolve(true); } }));
jest.mock('../feedback', () => ({ toast: (m: string) => { toasts.push(m); } }));

import { shareOut } from '../share-out';

const os = Platform.OS;
const setNav = (share?: (d: { text: string }) => Promise<void>) => { Object.defineProperty(globalThis, 'navigator', { value: share ? { share } : {}, configurable: true }); };

describe('WEB-Share-01 shareOut', () => {
  beforeEach(() => { copied.length = 0; toasts.length = 0; });
  afterEach(() => { Platform.OS = os; jest.restoreAllMocks(); });

  it('uses the phone share sheet in the app', async () => {
    Platform.OS = 'android';
    const spy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    await shareOut('hello', 'Title');
    expect(spy).toHaveBeenCalledWith({ title: 'Title', message: 'hello' });
    expect(copied).toEqual([]);
  });

  it('copies and says so in a browser with no share sheet', async () => {
    Platform.OS = 'web';
    setNav();
    await shareOut('hello');
    expect(copied).toEqual(['hello']);
    expect(toasts).toEqual(['Copied. Paste it anywhere.']);
  });

  it('uses the browser share sheet when there is one', async () => {
    Platform.OS = 'web';
    const sent: string[] = [];
    setNav((d) => { sent.push(d.text); return Promise.resolve(); });
    await shareOut('hello');
    expect(sent).toEqual(['hello']);
    expect(copied).toEqual([]);
  });

  it('stays quiet when the person closes the browser share sheet', async () => {
    Platform.OS = 'web';
    setNav(() => Promise.reject(Object.assign(new Error('closed'), { name: 'AbortError' })));
    await shareOut('hello');
    expect(copied).toEqual([]);
    expect(toasts).toEqual([]);
  });

  it('copies when the browser share sheet fails', async () => {
    Platform.OS = 'web';
    setNav(() => Promise.reject(new Error('NotAllowedError')));
    await shareOut('hello');
    expect(copied).toEqual(['hello']);
  });
});
