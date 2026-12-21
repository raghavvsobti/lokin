// app.json holds the config. This file only adds what depends on build-time values.
// Google sign-in on iOS needs the reversed iOS client id as a URL scheme
// (com.googleusercontent.apps.<id>). Without EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID the plugin
// is left out and Google sign-in simply does not show on iPhone.
module.exports = ({ config }) => {
  const iosId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '';
  const plugins = [...(config.plugins || [])];
  if (iosId) {
    const scheme = `com.googleusercontent.apps.${iosId.replace('.apps.googleusercontent.com', '')}`;
    plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme: scheme }]);
  }
  // One build (apk-201124a) went out with an empty `extra.gitSha` key, and the app config is part of
  // the runtime fingerprint. CI publishes each update a second time with LOKIN_GITSHA_KEY=1 so
  // that build still matches. Without it the config is exactly what every other build has.
  // Nothing per-build may go into this config: a build whose fingerprint differs from the
  // update's never receives over-the-air updates.
  return process.env.LOKIN_GITSHA_KEY === '1' ? { ...config, plugins, extra: { ...config.extra, gitSha: null } } : { ...config, plugins };
};
