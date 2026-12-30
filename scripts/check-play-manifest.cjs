// Run on bundletool dump manifest --module=base output (NOT the prebuild manifest).
const fs = require('node:fs');
const { blocked, components } = require('./play-config.cjs');
const xml = fs.readFileSync(process.argv[2], 'utf8');
const sdk = xml.match(/android:targetSdkVersion="(\d+)"/);
if (!sdk || Number(sdk[1]) < 36) throw Error('Expected target API 36+');
if (!/package="app\.lokin"/.test(xml)) throw Error('Unexpected package ID');
for (const name of [...blocked, ...Object.values(components).flat()]) {
  if (xml.includes('android:name="' + name + '"')) throw Error('Unexpected Play manifest declaration: ' + name);
}
console.log('Final Play manifest pass');
