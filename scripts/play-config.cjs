// Pure build config; callable without Expo for regression checks.
const blocked = [
  'READ_SMS', 'RECEIVE_SMS', 'SEND_SMS', 'WRITE_SMS', 'RECEIVE_MMS', 'RECEIVE_WAP_PUSH',
  'READ_CALL_LOG', 'WRITE_CALL_LOG', 'PROCESS_OUTGOING_CALLS', 'READ_PHONE_STATE',
  'USE_EXACT_ALARM', 'USE_FULL_SCREEN_INTENT', 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
  'REQUEST_INSTALL_PACKAGES', 'PACKAGE_USAGE_STATS', 'QUERY_ALL_PACKAGES',
  'READ_MEDIA_IMAGES', 'READ_MEDIA_VIDEO', 'SYSTEM_ALERT_WINDOW'
].map(name => 'android.permission.' + name);
const components = {
  service: ['app.lokin.talk.TalkListener', 'app.lokin.scroll.ScrollGuardService'],
  receiver: ['app.lokin.talk.PhoneReceiver', 'app.lokin.talk.NotNowReceiver', 'app.lokin.ring.RingReceiver', 'app.lokin.ring.RingAction', 'app.lokin.ring.RingBoot'],
  activity: ['app.lokin.ring.RingActivity']
};
function playConfig(config) {
  return {
    ...config,
    android: {
      ...config.android,
      versionCode: Number(process.env.BETTERISH_PLAY_VERSION_CODE || 1),
      permissions: (config.android.permissions || []).filter(name => !blocked.includes(name.startsWith('android.') ? name : 'android.permission.' + name)),
      blockedPermissions: [...new Set([...(config.android.blockedPermissions || []), ...blocked])]
    },
    // Play builds ship a reviewed bundle, not the sideload OTA channel.
    updates: { ...config.updates, enabled: false },
    plugins: [...config.plugins.map(p => Array.isArray(p) && p[0] === 'expo-build-properties'
      ? [p[0], { ...p[1], android: { ...p[1].android, targetSdkVersion: 36, compileSdkVersion: 36 } }]
      : p), './plugins/withPlayManifest.js']
  };
}
function removeSensitiveComponents(manifest) {
  manifest.$ = { ...manifest.$, 'xmlns:tools': 'http://schemas.android.com/tools' };
  const app = manifest.application[0];
  for (const [kind, names] of Object.entries(components)) {
    app[kind] = (app[kind] || []).filter(c => !names.includes(c.$['android:name']));
    for (const name of names) app[kind].push({ $: { 'android:name': name, 'tools:node': 'remove' } });
  }
  // Exact scheduling is optional user-granted special access; do not auto-grant USE_EXACT_ALARM.
  const exact = (manifest['uses-permission'] || []).find(p => p.$['android:name'] === 'android.permission.SCHEDULE_EXACT_ALARM');
  if (exact) {
    delete exact.$['android:maxSdkVersion'];
    exact.$['tools:remove'] = 'android:maxSdkVersion';
  }
}
module.exports = { playConfig, removeSensitiveComponents, blocked, components };
