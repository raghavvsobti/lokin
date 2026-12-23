import AsyncStorage from '@react-native-async-storage/async-storage';

import * as notify from '@/lib/notify';
import { storage } from '@/lib/storage';
import { clock, dayKey, now } from '@/lib/time';
import { advance, useTestClock } from '../../../../test/clock';
import { setAuth } from '../../../../test/mocks';
import { adoptLegacy, deleteDoc, readDocFile, saveDoc, startNewVault } from '../actions';
import { decryptFile, newKey, VaultCryptoError } from '../crypto';
import { useVaultDocs } from '../docs';
import { readBytes, tmpList, tmpWrite, vaultPath } from '../fsio';
import { enterVaultScreen, lockVault, onAppState, resetVaultLock, touchVault, unlockVault, useVaultLock, vaultKey } from '../lock';
import { DOC_KIND, backupText, defaultRemind, expiryText, isExpired, nextTicket, parseRoute, reminderDate, vaultText } from '../logic';
import { docAlert, planVault } from '../planners';
import { BLOB_KEY, loadDocs, loadKey, saveDocs } from '../secure';
import { empty, migrateV3, migrateV4, seed, useVault } from '../store';
import type { VaultDoc } from '../types';

jest.mock('@/lib/notify', () => {
  const actual = jest.requireActual('@/lib/notify');
  return { ...actual, reconcile: jest.fn(actual.reconcile) };
});
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined) }));

const input = (over: Partial<Parameters<typeof saveDoc>[0]> = {}) => ({ name: 'Passport', type: 'ID' as const, expires: '2031-03-15', time: null, remind: '6m' as const, car: false, route: null, ...over });

async function open() {
  const r = await unlockVault();
  expect(r.ok).toBe(true);
}

beforeEach(async () => {
  resetVaultLock();
  await AsyncStorage.clear();
  useVault.setState(empty() as never);
  useVaultDocs.getState().clear();
});

describe('vault rules', () => {
  it('DRIP-Vault-05 a fresh vault was never backed up', () => {
    expect(empty().settings.lastBackup).toBeNull();
    expect(backupText(null, now())).toBe('Never');
  });

  it('DRIP-Vault-04 a backup six days ago reads "6 days ago"', () => {
    const at = Date.UTC(2026, 11, 10, 12);
    expect(backupText(at - 6 * 864e5, at)).toBe('6 days ago');
  });

  it('DRIP-Vault-43 Insurance renews in a month name, never a stale year', () => {
    expect(expiryText({ type: 'Insurance', expires: '2028-02-29' }, '2027-03-01')).toBe('Renews in February');
    expect(expiryText({ type: 'ID', expires: '2031-03-15' }, '2027-03-01')).toBe('Until 2031');
  });

  it('DRIP-Vault-44 yesterday is Expired', () => {
    expect(expiryText({ type: 'ID', expires: '2026-12-09' }, '2026-12-10')).toBe('Expired');
    expect(isExpired({ type: 'ID', expires: '2026-12-09' }, '2026-12-10')).toBe(true);
  });

  it('DRIP-Vault-45 counts calendar days across a clock change', () => {
    expect(expiryText({ type: 'ID', expires: '2027-03-30' }, '2027-03-25')).toBe('5 days left');
    expect(expiryText({ type: 'ID', expires: '2027-03-26' }, '2027-03-25')).toBe('1 day left');
  });

  it('DRIP-Vault-46 the boarding pass is the next ticket, a past one is not', () => {
    const t = (id: string, expires: string) => ({ id, type: 'Ticket' as const, route: { from: 'DEL', to: 'BOM' }, expires, time: 440 });
    expect(nextTicket([t('past', '2026-12-01'), t('next', '2026-12-14')], '2026-12-10')?.id).toBe('next');
  });

  it('DRIP-DocAdd-04/05 defaults per type', () => {
    expect(defaultRemind('ID')).toBe('6m');
    expect(defaultRemind('Insurance')).toBe('1m');
    expect(defaultRemind('Ticket')).toBe('1d');
  });

  it('DRIP-DocAdd-09 a reminder date already past becomes tomorrow', () => {
    expect(reminderDate('2026-12-30', '1m', '2026-12-10')).toEqual({ day: '2026-12-11', tooClose: true });
  });

  it('DRIP-DocAdd-11 a month before 29 Feb is 29 Jan', () => {
    expect(reminderDate('2028-02-29', '1m', '2027-06-01')?.day).toBe('2028-01-29');
  });

  it('DRIP-DocAdd-12 a month before 31 Mar never lands in March', () => {
    expect(reminderDate('2027-03-31', '1m', '2027-01-01')?.day).toBe('2027-02-28');
    expect(reminderDate('2028-03-31', '1m', '2028-01-01')?.day).toBe('2028-02-29');
  });

  it('DRIP-DocAdd-14 a past date schedules nothing', () => {
    expect(reminderDate('2026-01-01', '1m', '2026-12-10')).toBeNull();
    expect(reminderDate(null, '1m', '2026-12-10')).toBeNull();
  });

  it('parses a route from a ticket name', () => {
    expect(parseRoute('Flight DEL to BOM')).toEqual({ from: 'DEL', to: 'BOM' });
    expect(parseRoute('Trip')).toBeNull();
  });

  it('DRIP-Vault-66 the plain list has no files and a header', () => {
    const text = vaultText([{ name: 'Passport', type: 'ID', expires: '2031-03-15' }], '2026-12-10');
    expect(text.split('\n')[0]).toBe('Betterish vault list. No files in here.');
    expect(text).toContain('Passport (ID): Until 2031');
  });

  it('DRIP-Vault-50 the Android build turns backup off', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    expect(require('../../../../app.json').expo.android.allowBackup).toBe(false);
  });
});

describe('vault alerts', () => {
  it('DRIP-Vault-78 Stash names a locked document by its type, never by a name', () => {
    expect(DOC_KIND).toEqual({ ID: 'ID document', Ticket: 'Ticket', Insurance: 'Insurance', Bill: 'Bill' });
    expect(JSON.stringify(DOC_KIND)).not.toContain('Passport');
  });

  it('DRIP-Vault-41 the alert names no document', () => {
    const a = docAlert({ type: 'ID', name: 'Passport' }, false);
    expect(a.title).toBe('A document needs you');
    expect(JSON.stringify(a)).not.toContain('Passport');
  });

  it('DRIP-Vault-42 with names on the title has the name', () => {
    expect(docAlert({ type: 'ID', name: 'Passport' }, true).title).toBe('Passport expires soon');
  });

  it('plans one 9:00 alert per dated document and none for past ones', () => {
    const at = useTestClock('2026-12-10T08:00');
    const entry = (id: string, expires: string | null) => ({ id, createdAt: 0, updatedAt: 0, deletedAt: null, type: 'ID' as const, expires, remind: '1m' as const, car: false, dismissedAt: null, blob: null });
    const out = planVault({ docs: [entry('a', '2027-06-10'), entry('b', '2026-01-01'), entry('c', null)], settings: empty().settings }, at);
    expect(out.map((r) => r.key)).toEqual(['vault:a:remind']);
    expect(out[0].kind).toBe('vault');
    expect(out[0].title).toBe('A document needs you');
  });

  it('DRIP-DocAdd-13 a new time zone moves the 9:00 alert', () => {
    const at = useTestClock('2026-12-10T08:00', 'UTC');
    const entry = { id: 'a', createdAt: 0, updatedAt: 0, deletedAt: null, type: 'ID' as const, expires: '2027-06-10', remind: '1m' as const, car: false, dismissedAt: null, blob: null };
    const a = planVault({ docs: [entry], settings: empty().settings }, at)[0].when;
    useTestClock('2026-12-10T08:00', 'Asia/Kolkata');
    const b = planVault({ docs: [entry], settings: empty().settings }, at)[0].when;
    expect(a).not.toEqual(b);
  });
});

describe('vault unlock', () => {
  it('DRIP-Vault-25 a phone with no screen lock stays locked and says why', async () => {
    setAuth({ result: { success: false, error: 'not_enrolled' } });
    const r = await unlockVault();
    expect(r.ok).toBe(false);
    expect(useVaultLock.getState().open).toBe(false);
    expect(useVaultLock.getState().message).toBe('Set a screen lock to use the vault.');
    expect(useVaultLock.getState().needsScreenLock).toBe(true);
  });

  it('DRIP-Vault-25b no enrolled level also refuses', async () => {
    setAuth({ enrolled: false });
    expect((await unlockVault()).ok).toBe(false);
    expect(useVaultLock.getState().message).toBe('Set a screen lock to use the vault.');
  });

  it('DRIP-Vault-26 passcode_not_set stays locked', async () => {
    setAuth({ result: { success: false, error: 'passcode_not_set' } });
    expect((await unlockVault()).ok).toBe(false);
    expect(useVaultLock.getState().open).toBe(false);
  });

  it('DRIP-Vault-27 a cancel stays locked with no error text', async () => {
    setAuth({ result: { success: false, error: 'user_cancel' } });
    expect(await unlockVault()).toMatchObject({ ok: false, reason: 'cancel', message: null });
    expect(useVaultLock.getState().message).toBeNull();
  });

  it('DRIP-Vault-28 a lockout says how long', async () => {
    setAuth({ result: { success: false, error: 'lockout' } });
    await unlockVault();
    expect(useVaultLock.getState().message).toBe('Too many tries. Try again in 30 seconds.');
    setAuth({ result: { success: false, error: 'lockout_permanent' } });
    await unlockVault();
    expect(useVaultLock.getState().message).toBe('Use your screen lock to open it.');
  });

  it('DRIP-Vault-29 success loads the key and the documents', async () => {
    await open();
    expect(useVaultLock.getState().open).toBe(true);
    expect(vaultKey()).toHaveLength(32);
    const saved = await saveDoc(input(), vaultKey());
    expect(saved.ok).toBe(true);
    lockVault();
    expect(useVaultDocs.getState().docs).toHaveLength(0);
    await open();
    expect(useVaultDocs.getState().docs.map((d) => d.name)).toEqual(['Passport']);
  });

  it('DRIP-Vault-14 the wrong key reads as unreadable and leaves the store empty', async () => {
    await open();
    await saveDoc(input(), vaultKey());
    lockVault();
    expect(await loadDocs(newKey())).toEqual({ ok: false, reason: 'unreadable' });
    const SecureStore = jest.requireMock('expo-secure-store') as { __reset: () => void };
    SecureStore.__reset(); // the Keystore key is gone, as on a restored phone
    const r = await unlockVault();
    expect(r).toMatchObject({ ok: false, reason: 'unreadable' });
    expect(useVaultDocs.getState().docs).toHaveLength(0);
    expect(useVaultLock.getState().open).toBe(false);
  });

  it('DRIP-Vault-13 the stored list is not JSON and holds no name', async () => {
    await open();
    await saveDoc(input({ name: 'Secret Passport Name' }), vaultKey());
    const raw = (await AsyncStorage.getItem(BLOB_KEY)) as string;
    expect(raw).toBeTruthy();
    expect(() => JSON.parse(raw)).toThrow();
    expect(raw).not.toContain('Secret');
    const plain = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('lokin.vault'));
    for (const k of plain) expect(String(await AsyncStorage.getItem(k))).not.toContain('Secret Passport Name');
  });

  it('keeps the key in the secure store, not in storage', async () => {
    const { key, fresh } = (await loadKey())!;
    expect(fresh).toBe(true);
    expect((await loadKey())!.fresh).toBe(false);
    expect(await storage.get('lokin.vault.vk')).toBeNull();
    expect(key).toHaveLength(32);
  });
});

describe('vault auto-lock', () => {
  const setLock = (autoLock: 'now' | '1m' | '5m') => useVault.getState().setSettings({ autoLock });

  it('DRIP-Vault-30 locks after the idle minute and zeroes the key', async () => {
    useTestClock('2026-12-10T10:00');
    await open();
    const k = vaultKey()!;
    advance(61_000);
    expect(useVaultLock.getState().open).toBe(false);
    expect(vaultKey()).toBeNull();
    expect([...k].every((b) => b === 0)).toBe(true);
  });

  it('DRIP-Vault-31 a touch resets the timer', async () => {
    useTestClock('2026-12-10T10:00');
    await open();
    advance(50_000);
    touchVault();
    advance(50_000);
    expect(useVaultLock.getState().open).toBe(true);
    advance(20_000);
    expect(useVaultLock.getState().open).toBe(false);
  });

  it('DRIP-Vault-32 "Right away" locks the moment the app leaves', async () => {
    await open();
    setLock('now');
    onAppState('background');
    expect(useVaultLock.getState().open).toBe(false);
  });

  it('DRIP-Vault-33 30 seconds away is still open', async () => {
    const at = useTestClock('2026-12-10T10:00');
    await open();
    onAppState('background', at);
    clock.set(at + 30_000);
    onAppState('active', at + 30_000);
    expect(useVaultLock.getState().open).toBe(true);
    expect(useVaultLock.getState().awaitingResume).toBe(false);
  });

  it('DRIP-Vault-34 90 seconds away is locked before the first paint', async () => {
    const at = useTestClock('2026-12-10T10:00');
    await open();
    onAppState('background', at);
    expect(useVaultLock.getState().awaitingResume).toBe(true);
    clock.set(at + 90_000);
    onAppState('active', at + 90_000);
    expect(useVaultLock.getState().open).toBe(false);
  });

  it('DRIP-Vault-35 a clock moved back locks', async () => {
    const at = useTestClock('2026-12-10T10:00');
    await open();
    clock.set(at - 3_600_000);
    touchVault();
    expect(useVaultLock.getState().open).toBe(false);
  });

  it('DRIP-Vault-36 locking drops the documents and clears temp copies', async () => {
    await open();
    await saveDoc(input(), vaultKey());
    await tmpWrite(new Uint8Array([1, 2, 3]), 'pdf');
    expect(tmpList()).toHaveLength(1);
    lockVault();
    expect(useVaultDocs.getState().docs).toEqual([]);
    expect(tmpList()).toEqual([]);
  });

  it('DRIP-Vault-39 leaving the screen with "Right away" locks, with a minute it waits', async () => {
    useTestClock('2026-12-10T10:00');
    await open();
    setLock('now');
    enterVaultScreen()();
    expect(useVaultLock.getState().open).toBe(false);
    await open();
    setLock('1m');
    const leave = enterVaultScreen();
    leave();
    expect(useVaultLock.getState().open).toBe(true);
    advance(61_000);
    expect(useVaultLock.getState().open).toBe(false);
  });

  it('coming back to the screen inside the grace keeps it open', async () => {
    useTestClock('2026-12-10T10:00');
    await open();
    const leave = enterVaultScreen();
    leave();
    advance(20_000);
    enterVaultScreen();
    touchVault();
    advance(20_000);
    expect(useVaultLock.getState().open).toBe(true);
  });
});

describe('vault documents', () => {
  const plain = async (bytes: Uint8Array) => {
    // A scan the camera left in the app folder.
    const { File, Paths } = jest.requireMock('expo-file-system') as { File: new (...p: unknown[]) => { create: (o?: { intermediates?: boolean }) => void; write: (b: Uint8Array) => void; uri: string }; Paths: { cache: unknown } };
    const f = new File(Paths.cache, `scan-${Math.random()}.jpg`);
    f.create({ intermediates: true });
    f.write(bytes);
    return f.uri;
  };

  it('DRIP-DocAdd-15 a scan is encrypted and the plain file deleted', async () => {
    await open();
    const uri = await plain(new Uint8Array([9, 8, 7, 6]));
    const r = await saveDoc(input({ source: { uri, name: 'Scan', mime: 'image/jpeg' } }), vaultKey());
    expect(r.ok).toBe(true);
    const doc = useVaultDocs.getState().docs[0];
    expect(doc.file?.path).toMatch(/^media\/vault\/.+\.lkv$/);
    const stored = await readBytes(doc.file!.path);
    expect(stored).not.toBeNull();
    expect([...stored!.subarray(0, 4)]).toEqual([0x4c, 0x4b, 0x56, 0x31]);
    expect(await readDocFile(doc, vaultKey()!)).toEqual(new Uint8Array([9, 8, 7, 6]));
    const files = (jest.requireMock('expo-file-system') as { __files: () => Record<string, number> }).__files();
    expect(Object.keys(files).filter((k) => k.includes('scan-'))).toEqual([]);
  });

  it('DRIP-DocAdd-20 an encryption failure adds nothing', async () => {
    await open();
    const uri = await plain(new Uint8Array([1]));
    const r = await saveDoc(input({ source: { uri, name: 'x', mime: 'image/jpeg' } }), new Uint8Array(3));
    expect(r).toEqual({ ok: false, error: 'save' });
    expect(useVaultDocs.getState().docs).toHaveLength(0);
    expect(useVault.getState().docs).toHaveLength(0);
  });

  it('DRIP-DocAdd-21 a reminder that fails still saves the document', async () => {
    (notify.reconcile as jest.Mock).mockRejectedValueOnce(new Error('no'));
    await open();
    const r = await saveDoc(input(), vaultKey());
    expect(r).toMatchObject({ ok: true, reminder: false });
    expect(useVaultDocs.getState().docs).toHaveLength(1);
  });

  it('refuses to save while locked', async () => {
    expect(await saveDoc(input(), null)).toEqual({ ok: false, error: 'locked' });
  });

  it('edits keep the id and createdAt, move updatedAt, and reschedule from the index', async () => {
    useTestClock('2026-12-10T10:00');
    await open();
    const first = await saveDoc(input(), vaultKey());
    if (!first.ok) throw new Error('save');
    const created = useVault.getState().docs[0].createdAt;
    advance(5000);
    await saveDoc(input({ id: first.id, expires: '2032-01-01' }), vaultKey());
    const e = useVault.getState().docs[0];
    expect(useVault.getState().docs).toHaveLength(1);
    expect(e.createdAt).toBe(created);
    expect(e.updatedAt).toBeGreaterThan(created);
    expect(e.expires).toBe('2032-01-01');
  });

  it('DRIP-Vault-17 delete removes the file, the entry and the alert', async () => {
    useTestClock('2026-12-10T10:00');
    await open();
    const uri = await plain(new Uint8Array([1, 2, 3]));
    const r = await saveDoc(input({ source: { uri, name: 'Scan', mime: 'image/jpeg' } }), vaultKey());
    if (!r.ok) throw new Error('save');
    const path = useVaultDocs.getState().docs[0].file!.path;
    expect(planVault(useVault.getState(), now())).toHaveLength(1);
    expect(await deleteDoc(r.id, vaultKey())).toBe(true);
    expect(await readBytes(path)).toBeNull();
    expect(useVault.getState().docs).toEqual([]);
    expect(planVault(useVault.getState(), now())).toHaveLength(0);
    expect(useVaultDocs.getState().docs).toEqual([]);
    expect((await loadDocs(vaultKey()!))).toEqual({ ok: true, docs: [] });
  });

  it('DRIP-Vault-51 a damaged file throws a crypto error, not a crash', async () => {
    await open();
    const uri = await plain(new Uint8Array([1, 2, 3, 4, 5]));
    await saveDoc(input({ source: { uri, name: 'Scan', mime: 'image/jpeg' } }), vaultKey());
    const doc = useVaultDocs.getState().docs[0];
    const { writeBytes } = jest.requireActual('../fsio') as typeof import('../fsio');
    const bytes = (await readBytes(doc.file!.path))!.slice();
    bytes[20] ^= 1;
    await writeBytes(doc.file!.path, bytes);
    await expect(readDocFile(doc, vaultKey()!)).rejects.toBeInstanceOf(VaultCryptoError);
  });

  it('a file is bound to its document id', async () => {
    await open();
    const uri = await plain(new Uint8Array([1, 2, 3]));
    await saveDoc(input({ source: { uri, name: 'Scan', mime: 'image/jpeg' } }), vaultKey());
    const doc = useVaultDocs.getState().docs[0];
    const blob = (await readBytes(doc.file!.path))!;
    expect(() => decryptFile(blob, vaultKey()!, 'another-doc')).toThrow();
  });
});

describe('vault migration', () => {
  it('DRIP-Vault-15 old plain documents are encrypted on the first unlock and the plain copies go', async () => {
    const { File, Paths } = jest.requireMock('expo-file-system') as { File: new (...p: unknown[]) => { create: (o?: { intermediates?: boolean }) => void; write: (b: Uint8Array) => void; uri: string }; Paths: { cache: unknown } };
    const f = new File(Paths.cache, 'old-scan.jpg');
    f.create({ intermediates: true });
    f.write(new Uint8Array([5, 5, 5]));
    const migrated = migrateV3({
      docs: [
        { id: 'p1', name: 'Passport', type: 'ID', expires: '2031-03-15T00:00:00', remindMonths: 6, file: { uri: f.uri, name: 'Scan', mime: 'image/jpeg' }, addedAt: '2021-03-15T10:00:00.000Z' },
        { id: 't1', name: 'Flight DEL to BOM', type: 'Ticket', expires: '2027-01-14T07:20:00', remindMonths: 1, route: { from: 'DEL', to: 'BOM' }, addedAt: '2026-11-20T10:00:00.000Z' },
      ],
      lastBackup: '2026-12-02T10:00:00.000Z',
    });
    useVault.setState(migrated as never);
    expect(useVault.getState().docs.map((d) => d.id)).toEqual(['p1', 't1']);
    expect(useVault.getState().settings.lastBackup).toBeNull();
    await open();
    expect(useVault.getState().docs.some((e) => e.plain)).toBe(false);
    const docs = useVaultDocs.getState().docs;
    expect(docs.map((d) => d.name)).toEqual(['Passport', 'Flight DEL to BOM']);
    expect(docs[1].time).toBe(440);
    expect(await readDocFile(docs[0], vaultKey()!)).toEqual(new Uint8Array([5, 5, 5]));
    expect(Object.keys((jest.requireMock('expo-file-system') as { __files: () => Record<string, number> }).__files()).some((k) => k.includes('old-scan'))).toBe(false);
    await storage.flush();
    expect((await AsyncStorage.getItem('lokin.vault')) ?? '').not.toContain('Passport');
  });

  it('DRIP-Vault-16 a cache file that is gone keeps the document without a file', async () => {
    useVault.setState(migrateV3({ docs: [{ id: 'p1', name: 'Passport', type: 'ID', expires: '2031-03-15T00:00:00', remindMonths: 6, file: { uri: 'file:///data/user/0/lokin/cache/gone.jpg', name: 'Scan' }, addedAt: '2021-03-15T10:00:00.000Z' }] }) as never);
    await open();
    const d = useVaultDocs.getState().docs[0];
    expect(d.file).toBeNull();
    expect(d.fileMissing).toBe(true);
  });

  it('adopting twice does not duplicate', async () => {
    useVault.setState(migrateV3({ docs: [{ id: 'p1', name: 'Passport', type: 'ID', remindMonths: 6, addedAt: '2021-03-15T10:00:00.000Z' }] }) as never);
    await open();
    await adoptLegacy(vaultKey()!);
    expect(useVaultDocs.getState().docs).toHaveLength(1);
  });

  it('seed documents have names only in memory', async () => {
    useVault.setState(seed(now()) as never);
    expect(JSON.stringify(useVault.getState().docs)).not.toContain('Passport');
    await open();
    expect(useVaultDocs.getState().docs.map((d: VaultDoc) => d.name)).toContain('Passport');
    expect(dayKey()).toBeTruthy();
  });

  it('saveDocs round trips', async () => {
    const key = newKey();
    await saveDocs(key, []);
    expect(await loadDocs(key)).toEqual({ ok: true, docs: [] });
  });

  it('path helper', () => expect(vaultPath('x')).toBe('media/vault/x.lkv'));
});

describe('vault key safety', () => {
  const SecureStore = () => jest.requireMock('expo-secure-store') as { __reset: () => void; getItemAsync: (k: string, o?: unknown) => Promise<string | null> };

  it('a lost key never gets replaced over an existing encrypted list', async () => {
    await open();
    await saveDoc(input({ name: 'Keep me' }), vaultKey());
    const oldKey = (await SecureStore().getItemAsync('lokin.vault.vk'))!;
    const blob = await AsyncStorage.getItem(BLOB_KEY);
    lockVault();
    SecureStore().__reset();
    expect(await loadKey()).toBeNull();
    expect(await unlockVault()).toMatchObject({ ok: false, reason: 'unreadable' });
    // No new key was written and the list is untouched, so the old key would still open it.
    expect(await SecureStore().getItemAsync('lokin.vault.vk')).toBeNull();
    expect(await AsyncStorage.getItem(BLOB_KEY)).toBe(blob);
    const { fromBase64 } = jest.requireActual('../crypto') as typeof import('../crypto');
    const r = await loadDocs(fromBase64(oldKey));
    expect(r.ok && r.docs.map((d) => d.name)).toEqual(['Keep me']);
  });

  it('a key that cannot be read fails the unlock and is never replaced', async () => {
    const SS = jest.requireMock('expo-secure-store') as { setItemAsync: (k: string, v: string) => Promise<void>; getItemAsync: (k: string) => Promise<string | null> };
    await SS.setItemAsync('lokin.vault.vk', 'c2hvcnQ=');
    const r = await unlockVault();
    expect(r).toMatchObject({ ok: false, reason: 'failed', message: 'The vault key could not be read. Try again.' });
    expect(useVaultLock.getState().open).toBe(false);
    expect(await SS.getItemAsync('lokin.vault.vk')).toBe('c2hvcnQ=');
  });

  it('starting a new vault after the key was lost clears the old list, files and index, then works', async () => {
    useTestClock('2026-12-10T10:00');
    await open();
    await saveDoc(input({ name: 'Old' }), vaultKey());
    lockVault();
    SecureStore().__reset();
    expect((await unlockVault()).ok).toBe(false);
    await startNewVault();
    expect(useVault.getState().docs).toEqual([]);
    expect(await AsyncStorage.getItem(BLOB_KEY)).toBeNull();
    await open();
    expect((await saveDoc(input({ name: 'New' }), vaultKey())).ok).toBe(true);
    lockVault();
    await open();
    expect(useVaultDocs.getState().docs.map((d) => d.name)).toEqual(['New']);
  });

  it('editing a file keeps the new encrypted file and removes the old one', async () => {
    await open();
    const { File, Paths } = jest.requireMock('expo-file-system') as { File: new (...p: unknown[]) => { create: (o?: { intermediates?: boolean }) => void; write: (b: Uint8Array) => void; uri: string }; Paths: { cache: unknown } };
    const mk = (b: number[]) => { const f = new File(Paths.cache, `s-${Math.random()}.jpg`); f.create({ intermediates: true }); f.write(new Uint8Array(b)); return f.uri; };
    const first = await saveDoc(input({ source: { uri: mk([1]), name: 'a', mime: 'image/jpeg' } }), vaultKey());
    if (!first.ok) throw new Error('save');
    const oldPath = useVaultDocs.getState().docs[0].file!.path;
    await saveDoc(input({ id: first.id, source: { uri: mk([2, 2]), name: 'b', mime: 'image/jpeg' } }), vaultKey());
    const doc = useVaultDocs.getState().docs[0];
    expect(doc.file!.path).not.toBe(oldPath);
    expect(await readBytes(oldPath)).toBeNull();
    expect(await readDocFile(doc, vaultKey()!)).toEqual(new Uint8Array([2, 2]));
  });
});

describe('vault migration safety', () => {
  const fs = () => jest.requireMock('expo-file-system') as { File: new (...p: unknown[]) => { create: (o?: { intermediates?: boolean }) => void; write: (b: Uint8Array) => void; uri: string }; Paths: { cache: unknown }; __files: () => Record<string, number> };

  it('FOUND-Store-08 a v3 legacy list moves onto its entries with the same id', () => {
    const d = { id: 'p1', name: 'Passport', type: 'ID' as const, remindMonths: 6, addedAt: '2021-03-15T10:00:00.000Z' };
    const v3 = migrateV3({ docs: [d] }) as { docs: { plain?: unknown }[] };
    const old = { docs: v3.docs.map(({ plain: _p, ...e }) => e), legacy: [d], settings: empty().settings };
    const out = migrateV4(old) as { docs: { id: string; plain?: unknown }[]; legacy?: unknown };
    expect(out.legacy).toBeUndefined();
    expect(out.docs).toHaveLength(1);
    expect(out.docs[0]).toMatchObject({ id: 'p1', plain: d });
  });

  it('a failed save during adoption keeps the plain copies for the next unlock', async () => {
    const f = new (fs().File)(fs().Paths.cache, 'keep-scan.jpg');
    f.create({ intermediates: true });
    f.write(new Uint8Array([7, 7]));
    useVault.setState(migrateV3({ docs: [{ id: 'p1', name: 'Passport', type: 'ID', remindMonths: 6, file: { uri: f.uri, name: 'Scan', mime: 'image/jpeg' }, addedAt: '2021-03-15T10:00:00.000Z' }] }) as never);
    const setSpy = jest.spyOn(storage, 'set').mockRejectedValueOnce(new Error('disk full'));
    await open();
    setSpy.mockRestore();
    expect(useVault.getState().docs[0].plain).toBeTruthy();
    expect(Object.keys(fs().__files()).some((k) => k.includes('keep-scan'))).toBe(true);
    expect(Object.keys(fs().__files()).some((k) => k.endsWith('.lkv'))).toBe(false);
    lockVault();
    await open();
    expect(useVault.getState().docs[0].plain).toBeUndefined();
    expect(Object.keys(fs().__files()).some((k) => k.includes('keep-scan'))).toBe(false);
    expect(await readDocFile(useVaultDocs.getState().docs[0], vaultKey()!)).toEqual(new Uint8Array([7, 7]));
  });
});
