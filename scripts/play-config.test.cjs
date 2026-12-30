const assert = require('node:assert/strict');
const app = require('../app.json').expo;
const config = require('../app.config.js');
const { blocked, components, removeSensitiveComponents } = require('./play-config.cjs');
const old = process.env.EXPO_PUBLIC_BETTERISH_PLAY_STORE;
delete process.env.EXPO_PUBLIC_BETTERISH_PLAY_STORE;
const sideload = config({ config: app });
assert.deepEqual(sideload.android, app.android);
assert.equal(sideload.updates.enabled, true);
process.env.EXPO_PUBLIC_BETTERISH_PLAY_STORE = '1';
const play = config({ config: app });
assert.equal(play.android.package, sideload.android.package);
assert.equal(play.updates.enabled, false);
assert(play.plugins.includes('./plugins/withPlayManifest.js'));
assert(!sideload.plugins.includes('./plugins/withPlayManifest.js'));
for (const name of blocked) {
  assert(play.android.blockedPermissions.includes(name));
  assert(!play.android.permissions.includes(name.replace('android.permission.', '')));
}
assert(play.android.permissions.includes('SCHEDULE_EXACT_ALARM'));
const androidBuild = play.plugins.find(p => Array.isArray(p) && p[0] === 'expo-build-properties')[1].android;
assert.equal(androidBuild.targetSdkVersion, 36);
assert.equal(androidBuild.compileSdkVersion, 37);
let manifest = { application: [{}], 'uses-permission': [{ $: { 'android:name': 'android.permission.SCHEDULE_EXACT_ALARM', 'android:maxSdkVersion': '32' } }] };
removeSensitiveComponents(manifest);
for (const [type, names] of Object.entries(components)) for (const name of names) {
  assert(manifest.application[0][type].some(t => t.$['android:name'] === name && t.$['tools:node'] === 'remove'));
}
assert.equal(manifest['uses-permission'][0].$['android:maxSdkVersion'], undefined);
if (old === undefined) delete process.env.EXPO_PUBLIC_BETTERISH_PLAY_STORE;
else process.env.EXPO_PUBLIC_BETTERISH_PLAY_STORE = old;
console.log('Play vs sideload config checks passed.');
