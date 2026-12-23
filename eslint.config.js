/**
 * Betterish lint guards (docs/specs/P1-FOUNDATIONS.md F13). Every rule here keeps one
 * piece of shared code behind one module. CI runs them in warning mode until the
 * group stage clears today's violations: see the "Guards" comment in
 * .github/workflows/ci.yml for how to make them blocking.
 */
const fs = require('node:fs');
const path = require('node:path');
const tsParser = require('./scripts/eslint-ts-parser.js');

const FEATURES_DIR = path.join(__dirname, 'src', 'features');

/** Names of the folders under src/features, read at load so a new feature needs no config edit. */
function featureNames() {
  if (!fs.existsSync(FEATURES_DIR)) return [];
  return fs.readdirSync(FEATURES_DIR, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== '__tests__').map((d) => d.name);
}

const pkg = (name, message) => ({ name, message });

/** Packages that only one module may import. `allow` lists the files that may. */
const SINGLE_OWNER = [
  { names: ['expo-notifications'], allow: ['src/lib/notify/**'], message: 'Only the notify engine in src/lib/notify/ imports expo-notifications (D11).' },
  { names: ['expo-haptics'], allow: ['src/lib/haptics.ts'], message: 'Use haptic from @/lib/haptics (D23).' },
  { names: ['expo-image-picker', 'expo-document-picker', 'expo-file-system'], allow: ['src/lib/media.ts', 'src/lib/erase.ts'], message: 'Use @/lib/media for files and pickers (D20).' },
  { names: ['@react-native-async-storage/async-storage'], allow: ['src/lib/storage.ts'], message: 'Use storage from @/lib/storage (F1.3).' },
];

const TEST_FILES = ['**/__tests__/**', 'test/**', 'e2e/**', 'scripts/**', '*.config.js'];

/** Restricted paths for every single-owner package except those in `except`. */
const restrictedPaths = (except = []) =>
  SINGLE_OWNER.filter((o) => o !== except).flatMap((o) => o.names.map((n) => pkg(n, o.message)));

// Flat config keeps only the last matching `no-restricted-imports`, so each file
// must match exactly one block that lists all of its restrictions.
const importBlocks = [
  { files: ['src/**/*.{ts,tsx}'], ignores: TEST_FILES, rules: { 'no-restricted-imports': ['error', { paths: restrictedPaths() }] } },
  ...SINGLE_OWNER.map((o) => ({
    files: o.allow,
    rules: { 'no-restricted-imports': ['error', { paths: restrictedPaths(o) }] },
  })),
];

/** A feature may not import another feature's store, by alias or by relative path. */
const featureBlocks = featureNames().map((own) => ({
  files: [`src/features/${own}/**/*.{ts,tsx}`],
  ignores: TEST_FILES,
  rules: {
    'no-restricted-imports': ['error', {
      paths: restrictedPaths(),
      patterns: featureNames().filter((f) => f !== own).map((other) => ({
        group: [`@/features/${other}/store`, `**/features/${other}/store`, `../${other}/store`],
        message: `Read ${other} numbers with useStat and write through its actions.ts (D10).`,
      })),
    }],
  },
}));

const NONDETERMINISTIC = [
  { selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']", message: 'Use now() from @/lib/time so tests can fix the clock (D8).' },
  { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: 'Use now() from @/lib/time so tests can fix the clock (D8).' },
  { selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']", message: 'Use newId() from @/lib/id, or a seeded generator in tests.' },
];

/**
 * Plugins that are not installed yet, stubbed with no-op rules so the `eslint-disable` comments in
 * the code resolve. Replace each with the real plugin (eslint-plugin-react-hooks, typescript-eslint)
 * when it is added to package.json, and delete the stub.
 */
const stubPlugin = (...ruleNames) => ({ rules: Object.fromEntries(ruleNames.map((n) => [n, { meta: { schema: [] }, create: () => ({}) }])) });
const reactHooksStub = stubPlugin('exhaustive-deps', 'rules-of-hooks');
const typescriptStub = stubPlugin('no-empty-object-type', 'no-require-imports', 'no-explicit-any', 'no-unused-vars');

module.exports = [
  { ignores: ['dist/**', 'node_modules/**', 'server/**', 'android/**', 'ios/**', '.expo/**', 'coverage/**', 'test-results/**', 'playwright-report/**', 'design/**', 'docs/**'] },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser: tsParser, sourceType: 'module' },
    plugins: { 'react-hooks': reactHooksStub, '@typescript-eslint': typescriptStub },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
  },
  { files: ['**/*.{ts,tsx}'], rules: { 'no-empty': ['error', { allowEmptyCatch: false }] } },
  ...importBlocks,
  ...featureBlocks,
  {
    files: ['src/lib/**/*.{ts,tsx}', 'src/features/**/*.{ts,tsx}'],
    ignores: ['src/lib/time.ts', ...TEST_FILES],
    rules: { 'no-restricted-syntax': ['error', ...NONDETERMINISTIC] },
  },
];
