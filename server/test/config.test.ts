import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config';

describe('config', () => {
  it('fails fast without MONGODB_URI in production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/MONGODB_URI is required/);
  });
  it('allows a missing URI in development and parses lists', () => {
    const c = loadConfig({ GOOGLE_CLIENT_IDS: 'a, b ,', WEB_ORIGINS: 'https://x.test', PORT: '8080' });
    expect(c.mongoUri).toBeNull();
    expect(c.googleClientIds).toEqual(['a', 'b']);
    expect(c.webOrigins).toEqual(['https://x.test']);
    expect(c.port).toBe(8080);
    expect(c.mongoDb).toBe('lokin');
  });
  it('rejects a bad port', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT/);
  });
});
