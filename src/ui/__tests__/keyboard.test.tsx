// Android draws edge to edge, so the window no longer shrinks for the
// keyboard. Every screen and sheet must lift its content itself, on Android
// as well as iOS, or the keyboard hides the field being typed in.
import { Platform, Text, TextInput } from 'react-native';

import { renderScreen } from '../../../test/render';
import { Screen } from '../screen';
import { Sheet } from '../sheet';
import * as kb from '../keyboard';
import { keyboardBehavior } from '../keyboard';

describe('keyboard lift', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each(['android', 'ios'] as const)('lifts content with padding on %s', (os) => {
    jest.replaceProperty(Platform, 'OS', os);
    expect(keyboardBehavior()).toBe('padding');
  });

  it('does nothing on web, where the browser handles it', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    expect(keyboardBehavior()).toBeUndefined();
  });

  it('Screen wraps its content so a focused field stays above the keyboard', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const spy = jest.spyOn(kb, 'keyboardBehavior');
    await renderScreen(<Screen><TextInput accessibilityLabel="Name" /></Screen>);
    expect(spy).toHaveBeenCalled();
    expect(spy.mock.results[0]?.value).toBe('padding');
  });

  it('Sheet lifts its card above the keyboard on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const spy = jest.spyOn(kb, 'keyboardBehavior');
    await renderScreen(<Sheet open onClose={() => undefined} title="Rename"><Text>x</Text></Sheet>);
    expect(spy).toHaveBeenCalled();
    expect(spy.mock.results[0]?.value).toBe('padding');
  });
});
