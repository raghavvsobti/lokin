/**
 * Shared mode switch for the CI guards. A guard runs in warn mode (report, exit 0)
 * or fail mode (report, exit 1). Order of precedence: --fail or --warn flag,
 * then the guard's own env var, then GUARD_MODE, then warn.
 * To make a guard blocking in CI set GUARD_MODE: fail in .github/workflows/ci.yml.
 */

/**
 * @param {string[]} argv process arguments after the script name
 * @param {NodeJS.ProcessEnv} env
 * @param {string} own name of the guard's own env var
 * @returns {'warn' | 'fail'}
 */
export function guardMode(argv, env, own) {
  if (argv.includes('--fail')) return 'fail';
  if (argv.includes('--warn')) return 'warn';
  const v = env[own] ?? env.GUARD_MODE;
  return v === 'fail' ? 'fail' : 'warn';
}

/** Read `--name value` from argv. */
export function flagValue(argv, name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}
