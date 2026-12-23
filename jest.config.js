// Unit and component tests live in __tests__ folders under src, and in test/.
// Date suites run four times, once per time zone project (F12), so a bug that only
// shows in one zone fails CI. Every other test runs once, in the `unit` project.
const DATE_SUITES = ['/time[^/]*\\.test\\.tsx?$', '/notify/.*\\.test\\.tsx?$', '/notify[^/]*\\.test\\.tsx?$', '/selectors\\.test\\.tsx?$'];

const base = {
  testTimeout: 20_000,
  preset: 'jest-expo',
  rootDir: __dirname,
  testEnvironment: '<rootDir>/test/tz-environment.js',
  setupFiles: ['<rootDir>/test/setup.ts'],
  setupFilesAfterEnv: ['<rootDir>/test/after-env.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-svg|zustand|@noble/.*))',
  ],
};

const tests = ['<rootDir>/src/**/__tests__/**/*.test.ts?(x)', '<rootDir>/test/**/*.test.ts?(x)'];

const ZONES = { kolkata: 'Asia/Kolkata', 'los-angeles': 'America/Los_Angeles', auckland: 'Pacific/Auckland', utc: 'UTC' };

// Coverage floor from README: src/lib 80 percent, the repo 50 percent. Off until the build is done,
// switch on in CI with COVERAGE_FLOOR=1.
const floor = process.env.COVERAGE_FLOOR === '1';

module.exports = {
  // CI runners with coverage are slower than a laptop. Keep real hangs visible but stop false timeouts.
  testTimeout: 20_000,
  projects: [
    { ...base, displayName: 'unit', globals: { __BETTERISH_TZ__: 'UTC' }, testMatch: tests, testPathIgnorePatterns: ['/node_modules/', ...DATE_SUITES] },
    ...Object.entries(ZONES).map(([name, tz]) => ({
      ...base,
      displayName: `tz-${name}`,
      testRegex: DATE_SUITES,
      testPathIgnorePatterns: ['/node_modules/'],
      globals: { __BETTERISH_TZ__: tz },
    })),
  ],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/__tests__/**', '!src/ui/icon-paths.ts'],
  coverageThreshold: { global: { lines: floor ? 50 : 0 }, ...(floor ? { './src/lib/': { lines: 80 } } : {}) },
};
