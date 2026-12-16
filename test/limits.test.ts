import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const SRC = join(__dirname, '..', 'src');

describe('no text limits', () => {
  it('LIMIT-02 no maxLength= in src except the sign-in code field', () => {
    const r = spawnSync('grep', ['-rnE', 'maxLength[[:space:]]*=', SRC, '--include=*.ts', '--include=*.tsx', '--exclude-dir=__tests__'], { encoding: 'utf8' });
    const hits = r.stdout.split('\n').filter(Boolean).filter((l) => !(l.includes(join('app', 'SignIn.tsx')) && /accessibilityLabel="Code"/.test(l)));
    expect(hits).toEqual([]);
  });
});
