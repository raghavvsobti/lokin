import { Platform } from 'react-native';

type Google = typeof import('../cloud/google.native');
type Signin = { GoogleSignin: { configure: jest.Mock; hasPlayServices: jest.Mock; signIn: jest.Mock } };

const load = (env: Record<string, string>, os: 'ios' | 'android'): { g: Google; s: Signin } => {
  jest.replaceProperty(Platform, 'OS', os);
  Object.assign(process.env, { EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '', EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: '' }, env);
  let g!: Google;
  let s!: Signin;
  jest.isolateModules(() => {
    s = require('@react-native-google-signin/google-signin');
    g = require('../cloud/google.native');
  });
  return { g, s };
};

afterEach(() => {
  jest.restoreAllMocks();
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
});

describe('Google sign in on iPhone', () => {
  it('PLATFORM-Google-01 iPhone is not ready without an iOS client id, even with a web one', () => {
    expect(load({ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'web.apps' }, 'ios').g.googleReady()).toBe(false);
  });

  it('PLATFORM-Google-02 iPhone is ready with both ids, and configure gets the iOS id and skips Play Services', async () => {
    const { g, s } = load({ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'web.apps', EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: 'ios.apps' }, 'ios');
    expect(g.googleReady()).toBe(true);
    await g.googleIdToken();
    expect(s.GoogleSignin.configure).toHaveBeenCalledWith({ webClientId: 'web.apps', iosClientId: 'ios.apps' });
    expect(s.GoogleSignin.hasPlayServices).not.toHaveBeenCalled();
  });

  it('PLATFORM-Google-03 Android needs only the web id and still checks Play Services', async () => {
    const { g, s } = load({ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'web.apps' }, 'android');
    expect(g.googleReady()).toBe(true);
    await g.googleIdToken();
    expect(s.GoogleSignin.configure).toHaveBeenCalledWith({ webClientId: 'web.apps' });
    expect(s.GoogleSignin.hasPlayServices).toHaveBeenCalled();
  });
});
