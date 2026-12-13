import { act } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderScreen } from '../../../../test/render';

// A navigator that tells the screen when it is covered and uncovered.
let mockFocus: (() => void | (() => void)) | null = null;
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => ({}), usePathname: () => '/', useFocusEffect: (cb: () => void | (() => void)) => { mockFocus = cb; } }));
const mockCapture = { prevent: jest.fn(async (_k: string) => undefined), allow: jest.fn(async (_k: string) => undefined) };
jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: (k: string) => mockCapture.prevent(k),
  allowScreenCaptureAsync: (k: string) => mockCapture.allow(k),
  addScreenshotListener: () => ({ remove: () => undefined }),
}));

const { useSecureScreen } = require('../secureScreen') as typeof import('../secureScreen');

function Private() {
  useSecureScreen('t');
  return <Text>private</Text>;
}

describe('screenshot block follows the screen that is showing', () => {
  it('SEC-Screen-10 on while showing, off once another screen covers it, on again when it comes back', async () => {
    await renderScreen(<Private />);
    expect(mockCapture.prevent).toHaveBeenCalledWith('t');
    let blur: (() => void) | void = undefined;
    await act(async () => { blur = mockFocus!() as (() => void) | void; });
    await act(async () => { (blur as unknown as () => void)(); });
    expect(mockCapture.allow).toHaveBeenCalledWith('t');
    await act(async () => { mockFocus!(); });
    expect(mockCapture.prevent).toHaveBeenCalledTimes(2);
  });
});
