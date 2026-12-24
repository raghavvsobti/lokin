import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { loadConfig } from '../src/config';

it('the blueprint keeps the live database name, so a rename never hides the accounts', () => {
  const yaml = readFileSync(join(__dirname, '../../render.yaml'), 'utf8');
  expect(/key: MONGODB_DB\s+value: (\S+)/.exec(yaml)?.[1]).toBe('lokin');
  expect(loadConfig({}).mongoDb).toBe('lokin');
});
