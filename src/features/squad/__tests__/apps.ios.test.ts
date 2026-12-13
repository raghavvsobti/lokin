import * as Clipboard from 'expo-clipboard';
import { Linking } from 'react-native';

import { openBotim } from '../apps';

afterEach(() => jest.restoreAllMocks());

describe('Botim on iPhone', () => {
  it('PLATFORM-Botim-01 copies the number and opens Botim by its URL scheme', async () => {
    const copy = jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true);
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    expect(await openBotim('+971500000000')).toBe('opened');
    expect(copy).toHaveBeenCalledWith('+971500000000');
    expect(open).toHaveBeenCalledWith('botim://');
  });

  it('PLATFORM-Botim-02 with no Botim it opens the App Store search and says missing', async () => {
    jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true);
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('no app')).mockResolvedValue(undefined as never);
    expect(await openBotim('+971500000000')).toBe('missing');
    expect(open).toHaveBeenLastCalledWith(expect.stringContaining('itms-apps://'));
  });
});
