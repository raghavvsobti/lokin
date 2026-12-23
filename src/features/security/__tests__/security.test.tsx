import fs from 'node:fs';
import path from 'node:path';

import { renderHook } from '@testing-library/react-native';

import { useSecureScreen } from '../secureScreen';
import { checkImport, IMPORT_MAX_BYTES } from '../importCheck';
import { safeUrl, telUrl } from '../safeUrl';

const mockPrevent = jest.fn(async (_k?: string) => undefined);
const mockAllow = jest.fn(async (_k?: string) => undefined);
jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: (k?: string) => mockPrevent(k),
  allowScreenCaptureAsync: (k?: string) => mockAllow(k),
}));

beforeEach(() => {
  mockPrevent.mockClear();
  mockAllow.mockClear();
});

describe('SEC useSecureScreen', () => {
  it('SEC-Screen-01 sets the secure flag while mounted and releases it on unmount', async () => {
    const { unmount } = await renderHook(() => useSecureScreen('lock'));
    expect(mockPrevent).toHaveBeenCalledWith('lock');
    expect(mockAllow).not.toHaveBeenCalled();
    await unmount();
    expect(mockAllow).toHaveBeenCalledWith('lock');
  });

  it('SEC-Screen-02 does nothing while `on` is false and follows it when it flips', async () => {
    const { rerender } = await renderHook(({ on }: { on: boolean }) => useSecureScreen('note', on), { initialProps: { on: false } });
    expect(mockPrevent).not.toHaveBeenCalled();
    await rerender({ on: true });
    expect(mockPrevent).toHaveBeenCalledWith('note');
    await rerender({ on: false });
    expect(mockAllow).toHaveBeenCalledWith('note');
  });

  it('SEC-Screen-03 a failing native call never throws', async () => {
    mockPrevent.mockRejectedValueOnce(new Error('no activity'));
    await expect(renderHook(() => useSecureScreen('x'))).resolves.toBeDefined();
  });
});

describe('SEC safeUrl', () => {
  it('SEC-Url-01 lets https, http, tel and mailto through', () => {
    expect(safeUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1');
    expect(safeUrl('tel:+971501234567')).toBe('tel:+971501234567');
    expect(safeUrl('mailto:a@b.co')).toBe('mailto:a@b.co');
  });

  it('SEC-Url-02 refuses javascript, intent, file, content, data, market and junk', () => {
    for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'intent://x#Intent;scheme=http;end', 'file:///data/data/app.lokin/x', 'content://x/y', 'data:text/html,hi', 'market://details?id=x', 'java\nscript:alert(1)', '', 'example.com', '//evil.com']) {
      expect(safeUrl(bad)).toBeNull();
    }
  });

  it('SEC-Url-03 telUrl keeps only digits and a leading plus', () => {
    expect(telUrl('+971 (50) 123-4567')).toBe('tel:+971501234567');
    expect(telUrl('0800 1234;rm')).toBe('tel:08001234');
    expect(telUrl('abc')).toBeNull();
  });
});

describe('SEC checkImport', () => {
  const good = () => ({ manifest: { app: 'betterish', exportedAt: 1, schema: { settings: 1 }, media: false }, data: { settings: { name: 'A' } } });

  it('SEC a file exported before the rename, marked lokin, still imports', () => {
    const old = { ...good(), manifest: { ...good().manifest, app: 'lokin' } };
    expect(checkImport(JSON.stringify(old), { settings: 1 }).ok).toBe(true);
    const other = { ...good(), manifest: { ...good().manifest, app: 'other' } };
    expect(checkImport(JSON.stringify(other), { settings: 1 }).ok).toBe(false);
  });
  const text = (o: unknown) => JSON.stringify(o);

  it('SEC-Import-01 accepts a real export and returns the parsed data', () => {
    const r = checkImport(text(good()), { settings: 1 });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.settings).toEqual({ name: 'A' });
  });

  it('SEC-Import-02 refuses text that is too big, not JSON, or the wrong shape', () => {
    expect(checkImport('x'.repeat(IMPORT_MAX_BYTES + 1), {})).toEqual({ ok: false, reason: 'too-big' });
    expect(checkImport('{nope', {})).toEqual({ ok: false, reason: 'not-json' });
    expect(checkImport('[]', {})).toEqual({ ok: false, reason: 'shape' });
    expect(checkImport(text({ manifest: { app: 'other' }, data: {} }), {})).toEqual({ ok: false, reason: 'shape' });
    expect(checkImport(text({ ...good(), data: [] }), {})).toEqual({ ok: false, reason: 'shape' });
  });

  it('SEC-Import-03 refuses an export from a newer app and unknown stores are dropped', () => {
    const newer = good();
    newer.manifest.schema.settings = 2;
    expect(checkImport(text(newer), { settings: 1 })).toEqual({ ok: false, reason: 'newer' });
    const extra = good();
    (extra.data as Record<string, unknown>).evil = { a: 1 };
    const r = checkImport(text(extra), { settings: 1 });
    expect(r.ok && Object.keys(r.data)).toEqual(['settings']);
  });

  it('SEC-Import-04 refuses __proto__, constructor and prototype keys at any depth', () => {
    const raw = '{"manifest":{"app":"betterish","exportedAt":1,"schema":{"settings":1},"media":false},"data":{"settings":{"a":[{"__proto__":{"polluted":true}}]}}}';
    expect(checkImport(raw, { settings: 1 })).toEqual({ ok: false, reason: 'unsafe-key' });
    const ctor = text(good()).replace('"name"', '"constructor"');
    expect(checkImport(ctor, { settings: 1 })).toEqual({ ok: false, reason: 'unsafe-key' });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('SEC manifest', () => {
  const android = (JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../../app.json'), 'utf8')) as { expo: { android: { blockedPermissions?: string[]; permissions: string[]; allowBackup: boolean } } }).expo.android;

  it('SEC-Manifest-01 blocks permissions that libraries add but Betterish never uses', () => {
    for (const p of ['android.permission.WRITE_EXTERNAL_STORAGE', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.WRITE_CONTACTS']) {
      expect(android.blockedPermissions).toContain(p);
    }
  });

  it('SEC-Manifest-02 nothing is both requested and blocked, and backup stays off', () => {
    const asked = android.permissions.map((p) => `android.permission.${p}`);
    expect((android.blockedPermissions ?? []).filter((p) => asked.includes(p))).toEqual([]);
    expect(android.allowBackup).toBe(false);
  });
});
