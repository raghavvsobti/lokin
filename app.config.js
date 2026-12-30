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
  // Nothing per-build may go into this config: it is part of the runtime fingerprint, and a build
  // whose fingerprint differs from the update's never receives over-the-air updates.
  const result = { ...config, plugins };
  return process.env.EXPO_PUBLIC_BETTERISH_PLAY_STORE === '1'
    ? require('./scripts/play-config.cjs').playConfig(result) : result;
};
