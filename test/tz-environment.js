/**
 * Jest environment that fixes the process time zone for a project. The zone comes from
 * `globals.__BETTERISH_TZ__` in jest.config.js. It is set on the real process before the sandbox
 * is built, because `process.env.TZ` assigned inside a test file does not reach Node's zone
 * cache in every Node version, and workers are shared between projects.
 */
const Base = require('jest-expo/src/preset/nativeEnvironment.js');

class TzEnvironment extends Base {
  constructor(config, context) {
    const tz = config.projectConfig.globals.__BETTERISH_TZ__;
    if (tz) process.env.TZ = tz;
    super(config, context);
  }
}

module.exports = TzEnvironment;
module.exports.TestEnvironment = TzEnvironment;
