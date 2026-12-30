// Play-only manifest merge exclusions. Keep the sideload module manifests unchanged.
const { withAndroidManifest } = require('expo/config-plugins');
const { removeSensitiveComponents } = require('../scripts/play-config.cjs');

module.exports = config => withAndroidManifest(config, cfg => {
  removeSensitiveComponents(cfg.modResults.manifest);
  return cfg;
});
