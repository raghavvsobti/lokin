import { Platform } from 'react-native';

/**
 * How a KeyboardAvoidingView should lift content above the keyboard.
 * Android draws edge to edge, so the window no longer shrinks for the
 * keyboard: native apps must pad on Android as well as iOS. The browser
 * handles it on web.
 */
export function keyboardBehavior(): 'padding' | undefined {
  return Platform.OS === 'web' ? undefined : 'padding';
}
