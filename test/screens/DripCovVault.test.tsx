import { AccessibilityInfo, Alert, PixelRatio } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as ScreenCapture from 'expo-screen-capture';
import * as ImagePicker from 'expo-image-picker';
import * as Manipulator from 'expo-image-manipulator';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';

import DocAdd from '@/app/DocAdd';
import Vault from '@/app/Vault';
import * as actions from '@/features/vault/actions';
import { openElsewhere, saveDoc } from '@/features/vault/actions';
import { tmpList, tmpWrite } from '@/features/vault/fsio';
import { useVaultDocs } from '@/features/vault/docs';
import { lockVault, onAppState, resetVaultLock, unlockVault, useVaultLock, vaultKey } from '@/features/vault/lock';
import { defaultRemind, REMIND_LABEL } from '@/features/vault/logic';
import { BLOB_KEY } from '@/features/vault/secure';
import { useVault } from '@/features/vault/store';
import { registry } from '@/lib/registry';
import { storage } from '@/lib/storage';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';
import { files, queueDocuments, queueImages, queuePicked, pickerCalls, setAuth, wallDate, asAndroid } from '../mocks';

// The date dialogs here are the Android ones. Jest runs as iOS.
beforeEach(asAndroid);

jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: jest.fn(async () => undefined),
  allowScreenCaptureAsync: jest.fn(async () => undefined),
  addScreenshotListener: jest.fn(() => ({ remove: jest.fn() })),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined), isAvailableAsync: jest.fn(async () => true) }));

type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] | null };
const findAll = (pred: (n: Node) => boolean): Node[] => {
  const out: Node[] = [];
  const walk = (n: Node | string | null | (Node | string)[]) => {
    if (!n || typeof n === 'string') return;
    if (Array.isArray(n)) return n.forEach(walk);
    if (pred(n)) out.push(n);
    (n.children ?? []).forEach(walk);
  };
  walk(screen.toJSON() as never);
  return out;
};
const noClip = () => {
  const texts = screen.queryAllByText(/./);
  expect(texts.length).toBeGreaterThan(0);
  for (const t of texts) {
    expect(t.props.numberOfLines).toBeUndefined();
    expect(t.props.ellipsizeMode).toBeUndefined();
  }
};

let n = 0;
/** A real file in the fake cache folder, like a picker leaves. */
function cacheFile(name: string, bytes = 1000) {
  const f = new File(Paths.cache, `${n++}-${name}`);
  f.create({ intermediates: true });
  f.write(new Uint8Array(bytes));
  return f.uri;
}

/** The manipulator writes its JPEG into the cache like the real one. */
function fakeManipulator() {
  jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation((() => {
    const ctx = {
      resize: () => ctx,
      renderAsync: async () => ({ width: 800, height: 600, saveAsync: async () => ({ uri: cacheFile('out.jpg', 500), width: 800, height: 600 }) }),
    };
    return ctx;
  }) as never);
}

const MB = 1024 * 1024;
const base = { type: 'ID' as const, expires: '2031-03-15', time: null, remind: '6m' as const, car: false, route: null };

/** Add a document while unlocked, then lock again. */
async function addDoc(name: string, extra: Partial<Parameters<typeof saveDoc>[0]> = {}) {
  expect((await unlockVault()).ok).toBe(true);
  const r = await saveDoc({ name, ...base, ...extra }, vaultKey());
  expect(r.ok).toBe(true);
  lockVault();
}

beforeEach(async () => {
  await storage.remove(BLOB_KEY);
  useTestClock('2026-12-10T12:00:00');
  registry.resetAll();
  resetVaultLock();
  useVaultDocs.getState().clear();
  (router.back as jest.Mock).mockClear();
  (ScreenCapture.preventScreenCaptureAsync as jest.Mock).mockClear();
  (ScreenCapture.allowScreenCaptureAsync as jest.Mock).mockClear();
  (Sharing.shareAsync as jest.Mock).mockClear();
  (ImagePicker.launchCameraAsync as jest.Mock).mockClear();
});
afterEach(() => { jest.restoreAllMocks(); lockVault(); });

const open = async (ui = <Vault />) => {
  const r = await renderScreen(ui);
  await act(async () => {});
  return r;
};

describe('Vault', () => {
  it('DRIP-Vault-18 Delete in the viewer asks Delete {name}? This cannot be undone.', async () => {
    await addDoc('Passport');
    await open();
    await fireEvent.press(screen.getByText('Passport'));
    await fireEvent.press(screen.getByText('Delete'));
    expect(screen.getByText('Delete Passport?')).toBeTruthy();
    expect(screen.getByText('This cannot be undone.')).toBeTruthy();
    expect(useVault.getState().docs).toHaveLength(1);
  });

  it('DRIP-Vault-19 mounting Vault blocks screen capture under the key vault', async () => {
    await renderScreen(<Vault />);
    expect(ScreenCapture.preventScreenCaptureAsync).toHaveBeenCalledWith('vault');
    expect(ScreenCapture.allowScreenCaptureAsync).not.toHaveBeenCalled();
  });

  it('DRIP-Vault-20 leaving Vault allows screen capture again', async () => {
    const { unmount } = await renderScreen(<Vault />);
    await unmount();
    expect(ScreenCapture.allowScreenCaptureAsync).toHaveBeenCalledWith('vault');
  });

  it('DRIP-Vault-21 the document viewer is not a Modal', async () => {
    await addDoc('Passport');
    await open();
    await fireEvent.press(screen.getByLabelText('Lock the vault, After 1 minute'));
    expect(findAll((x) => x.type === 'Modal').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByLabelText('After 5 minutes'));
    await fireEvent.press(screen.getByText('Passport'));
    expect(screen.getByText('Close')).toBeTruthy();
    expect(findAll((x) => x.type === 'Modal')).toHaveLength(0);
  });

  it('DRIP-Vault-22 with the block off the flag is not set, and turning it off asks once', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('Block screenshots'));
    expect(screen.getByText('Turn off screenshot block?')).toBeTruthy();
    expect(useVault.getState().settings.blockScreenshots).toBe(true);
    await fireEvent.press(screen.getByText('Turn off'));
    expect(useVault.getState().settings.blockScreenshots).toBe(false);
    expect(screen.queryByText('Turn off screenshot block?')).toBeNull();
    (ScreenCapture.preventScreenCaptureAsync as jest.Mock).mockClear();
    const second = await renderScreen(<Vault />);
    expect(ScreenCapture.preventScreenCaptureAsync).not.toHaveBeenCalled();
    await second.unmount();
  });

  it('DRIP-Vault-37 on resume the first frame is the locked card with no document content', async () => {
    await addDoc('Secret passport');
    await open();
    expect(screen.getByText('Secret passport')).toBeTruthy();
    await act(async () => { onAppState('background'); });
    expect(screen.getByText('The vault is locked')).toBeTruthy();
    expect(screen.queryByText('Secret passport')).toBeNull();
    await act(async () => { onAppState('active'); });
    expect(screen.getByText('Secret passport')).toBeTruthy();
  });

  it('DRIP-Vault-38 the screen going off locks a vault set to Right away', async () => {
    await addDoc('Secret passport');
    useVault.getState().setSettings({ autoLock: 'now' });
    await open();
    expect(useVaultLock.getState().open).toBe(true);
    await act(async () => { onAppState('background'); });
    expect(useVaultLock.getState().open).toBe(false);
    expect(vaultKey()).toBeNull();
    expect(screen.queryByText('Secret passport')).toBeNull();
  });

  it('DRIP-Vault-47 an 80 character name at font scale 2 wraps with nothing clipped', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    const name = 'Longname '.repeat(9).trim().slice(0, 80);
    await addDoc(name);
    await open();
    expect(screen.getByText(name)).toBeTruthy();
    noClip();
  });

  it('DRIP-Vault-49 while the viewer is up the page behind is hidden from the screen reader and shows again on close', async () => {
    await addDoc('Passport');
    await open();
    const hidden = () => findAll((x) => x.props.importantForAccessibility === 'no-hide-descendants').length;
    expect(hidden()).toBe(0);
    await fireEvent.press(screen.getByText('Passport'));
    expect(hidden()).toBe(1);
    expect(findAll((x) => x.props.accessibilityViewIsModal === true)).toHaveLength(1);
    await fireEvent.press(screen.getByText('Close'));
    expect(hidden()).toBe(0);
    expect(screen.getByText('Passport')).toBeTruthy();
  });

  it('DRIP-Vault-52 Open file on a PDF asks first and shares only after Open', async () => {
    await addDoc('Policy', { source: { uri: cacheFile('p.pdf'), name: 'policy.pdf', mime: 'application/pdf' } });
    await open();
    await fireEvent.press(screen.getByText('Policy'));
    await fireEvent.press(screen.getByText('Open file'));
    expect(screen.getByText('Open in another app?')).toBeTruthy();
    expect(screen.getByText("This opens the file in another app. Betterish can't block screenshots there.")).toBeTruthy();
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Open'));
    await act(async () => {});
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
  });
});

describe('Vault temp copies', () => {
  it('DRIP-Vault-53 the decrypted copy handed to another app is deleted afterwards', async () => {
    expect((await unlockVault()).ok).toBe(true);
    const r = await saveDoc({ name: 'Policy', ...base, source: { uri: cacheFile('p.pdf'), name: 'policy.pdf', mime: 'application/pdf' } }, vaultKey());
    expect(r.ok).toBe(true);
    const doc = useVaultDocs.getState().docs[0];
    let during: string[] = [];
    (Sharing.shareAsync as jest.Mock).mockImplementationOnce(async () => { during = tmpList(); });
    await openElsewhere(doc, vaultKey()!);
    expect(during).toHaveLength(1);
    expect(during[0]).toContain('vault-tmp');
    expect(tmpList()).toEqual([]);
    expect(Object.keys(files()).filter((k) => k.includes('vault-tmp'))).toEqual([]);
  });

  it('DRIP-Vault-54 leftover temp copies are swept when the app starts', async () => {
    await tmpWrite(new Uint8Array([1, 2, 3]), 'pdf');
    await tmpWrite(new Uint8Array([4, 5, 6]), 'jpg');
    expect(tmpList()).toHaveLength(2);
    jest.isolateModules(() => { require('@/features/vault/boot'); });
    expect(tmpList()).toEqual([]);
  });
});

describe('DocAdd', () => {
  it('DRIP-DocAdd-01 a locked vault asks to unlock first and a denied prompt goes back to Vault', async () => {
    setAuth({ result: { success: false, error: 'user_cancel' } });
    const auth = jest.requireMock('expo-local-authentication').authenticateAsync as jest.Mock;
    auth.mockClear();
    await open(<DocAdd />);
    expect(auth).toHaveBeenCalledTimes(1);
    expect(screen.getByText('The vault is locked')).toBeTruthy();
    expect(screen.queryByLabelText('Name')).toBeNull();
    expect(router.back).toHaveBeenCalled();
  });

  it('DRIP-DocAdd-05 a Ticket starts at 1 day before', async () => {
    expect(defaultRemind('Ticket')).toBe('1d');
    expect(REMIND_LABEL['1d']).toBe('1 day before');
    await open(<DocAdd />);
    await fireEvent.press(screen.getByText('Ticket'));
    expect(screen.getByLabelText('Remind me, 1 day before')).toBeTruthy();
  });

  it('DRIP-DocAdd-06 a Ticket date opens the date dialog and Time the time dialog, with no steppers', async () => {
    await open(<DocAdd />);
    await fireEvent.press(screen.getByText('Ticket'));
    await fireEvent.press(screen.getByLabelText('Date, not set'));
    await fireEvent.press(screen.getByLabelText('Time, not set'));
    expect(pickerCalls().map((c) => c.mode)).toEqual(['date', 'time']);
    expect(screen.queryByLabelText(/^(Fewer|More|Plus|Minus)/)).toBeNull();
  });

  it('DRIP-DocAdd-07 an ID Expires opens a date dialog with a sane range', async () => {
    await open(<DocAdd />);
    await fireEvent.press(screen.getByLabelText('Expires, not set'));
    const call = pickerCalls()[0];
    expect(call.mode).toBe('date');
    expect((call.minimumDate as Date).getFullYear()).toBe(2025);
    expect((call.maximumDate as Date).getFullYear()).toBe(2056);
  });

  it('DRIP-DocAdd-08 Clear on a set date makes the row read Add again', async () => {
    queuePicked(wallDate(2031, 3, 15));
    await open(<DocAdd />);
    await fireEvent.press(screen.getByLabelText('Expires, not set'));
    expect(screen.queryByLabelText('Expires, not set')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Clear Expires'));
    expect(screen.getByLabelText('Expires, not set')).toBeTruthy();
    expect(screen.getByText('Add')).toBeTruthy();
  });

  it('DRIP-DocAdd-10 a reminder date already past shows the tomorrow at 9 line', async () => {
    queuePicked(wallDate(2026, 12, 30));
    await open(<DocAdd />);
    await fireEvent.press(screen.getByLabelText('Expires, not set'));
    expect(screen.getByText("Too close for that. We'll remind you tomorrow at 9.")).toBeTruthy();
  });

  it('DRIP-DocAdd-16 a denied camera shows an alert with Open settings', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: false });
    await open(<DocAdd />);
    await fireEvent.press(screen.getByText('Scan'));
    await act(async () => {});
    expect(alert).toHaveBeenCalledTimes(1);
    expect((alert.mock.calls[0][2] ?? []).map((b) => b.text)).toContain('Open settings');
  });

  it('DRIP-DocAdd-17 a 30 MB file says That file is over 25 MB.', async () => {
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile('big.pdf', 30 * MB), name: 'big.pdf', mimeType: 'application/pdf', size: 30 * MB }] });
    await open(<DocAdd />);
    await fireEvent.press(screen.getByText('Pick file'));
    await act(async () => {});
    expect(screen.getByText('That file is over 25 MB.')).toBeTruthy();
    expect(screen.getByText('Scan it or pick a file')).toBeTruthy();
  });

  it('DRIP-DocAdd-18 a picked file names an empty name after the file without its extension', async () => {
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile('s.pdf'), name: 'passport-scan.pdf', mimeType: 'application/pdf', size: 1000 }] });
    await open(<DocAdd />);
    await fireEvent.press(screen.getByText('Pick file'));
    await act(async () => {});
    expect(screen.getByLabelText('Name').props.value).toBe('passport-scan');
  });

  it('DRIP-DocAdd-19 a picked file leaves a typed name alone', async () => {
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile('s.pdf'), name: 'passport-scan.pdf', mimeType: 'application/pdf', size: 1000 }] });
    await open(<DocAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'My passport');
    await fireEvent.press(screen.getByText('Pick file'));
    await act(async () => {});
    expect(screen.getByLabelText('Name').props.value).toBe('My passport');
    expect(screen.getByText('passport-scan.pdf')).toBeTruthy();
  });

  it('DRIP-DocAdd-22 while a 10 MB file is saving the button reads Saving, a second press does nothing and progress shows', async () => {
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile('s.pdf', 10 * MB), name: 'scan.pdf', mimeType: 'application/pdf', size: 10 * MB }] });
    let finish: (v: Awaited<ReturnType<typeof saveDoc>>) => void = () => undefined;
    const spy = jest.spyOn(actions, 'saveDoc').mockImplementation(() => new Promise((res) => { finish = res; }));
    await open(<DocAdd />);
    await fireEvent.press(screen.getByText('Pick file'));
    await act(async () => {});
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Saving')).toBeTruthy();
    expect(screen.getByText('Encrypting the file…')).toBeTruthy();
    await fireEvent.press(screen.getByText('Saving'));
    expect(spy).toHaveBeenCalledTimes(1);
    await act(async () => { finish({ ok: true, id: 'x', reminder: true }); });
    expect(screen.queryByText('Encrypting the file…')).toBeNull();
  });

  it('DRIP-DocAdd-23 a ticket named Flight DEL to BOM keeps its route and shows the boarding pass', async () => {
    queuePicked(wallDate(2026, 12, 14));
    const first = await open(<DocAdd />);
    await fireEvent.press(screen.getByText('Ticket'));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Flight DEL to BOM');
    await fireEvent.press(screen.getByLabelText('Date, not set'));
    await fireEvent.press(screen.getByText('Save'));
    await act(async () => {});
    expect(useVaultDocs.getState().docs[0].route).toEqual({ from: 'DEL', to: 'BOM' });
    lockVault();
    await first.unmount();
    await open(<Vault />);
    expect(screen.getByLabelText(/^Flight DEL to BOM, /)).toBeTruthy();
  });

  it('DRIP-DocAdd-24 a ticket with no route shows the hint', async () => {
    await open(<DocAdd />);
    await fireEvent.press(screen.getByText('Ticket'));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Trip');
    expect(screen.getByText(/Add the route like DEL to BOM/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Flight DEL to BOM');
    expect(screen.queryByText(/Add the route like DEL to BOM/)).toBeNull();
  });

  it('DRIP-DocAdd-25 the same type and date as a saved one warns and still saves', async () => {
    await addDoc('Passport', { expires: '2031-03-15' });
    queuePicked(wallDate(2031, 3, 15));
    await open(<DocAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Licence');
    await fireEvent.press(screen.getByLabelText('Expires, not set'));
    expect(screen.getByText('You may already have this one.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    await act(async () => {});
    expect(useVaultDocs.getState().docs.map((d) => d.name).sort()).toEqual(['Licence', 'Passport']);
  });

  it('DRIP-DocAdd-26 Cancel on a dirty form asks Discard this document? and Discard deletes the temp file', async () => {
    fakeManipulator();
    queueImages({ canceled: false, assets: [{ uri: cacheFile('shot.jpg'), width: 800, height: 600, fileSize: 1000, fileName: 'shot.jpg' }] });
    await open(<DocAdd />);
    await fireEvent.press(screen.getByText('Scan'));
    await act(async () => {});
    expect(Object.keys(files()).filter((k) => k.includes('/media/tmp/') && k.endsWith('.jpg'))).toHaveLength(1);
    await fireEvent.press(screen.getByText('Cancel'));
    expect(screen.getByText('Discard this document?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Discard'));
    await act(async () => {});
    expect(Object.keys(files()).filter((k) => k.includes('/media/'))).toEqual([]);
  });

  it('DRIP-DocAdd-27 mounting DocAdd blocks screen capture', async () => {
    await renderScreen(<DocAdd />);
    expect(ScreenCapture.preventScreenCaptureAsync).toHaveBeenCalledWith('vault');
  });

  it('DRIP-DocAdd-35 Save with no name buzzes once, saves nothing and shows a red line that clears when fixed', async () => {
    await open(<DocAdd />);
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useVaultDocs.getState().docs).toHaveLength(0);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Give it a name.').props.style).color).toBe('#b3261e');
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Passport');
    expect(screen.queryByText('Give it a name.')).toBeNull();
  });

  it('DRIP-DocAdd-28 the name error is an alert the screen reader announces', async () => {
    await open(<DocAdd />);
    await fireEvent.press(screen.getByText('Save'));
    const err = screen.getByText('Give it a name.');
    expect(err.props.accessibilityRole).toBe('alert');
    expect(err.props.accessibilityLiveRegion).toBe('polite');
  });

  it('DRIP-DocAdd-29 at font scale 2 nothing is clipped', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    await open(<DocAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Longname '.repeat(6).trim());
    noClip();
  });

  it('DRIP-DocAdd-30 the Lock row is a plain label, not something that looks tappable', async () => {
    await open(<DocAdd />);
    const row = screen.getByLabelText(/^Lock, /);
    expect(row.props.accessibilityRole).toBeUndefined();
    expect(row.props.onPress ?? row.props.onClick).toBeUndefined();
  });
});

describe('Vault locked card', () => {
  it('DRIP-Vault-48 the locked card puts screen reader focus on Unlock', async () => {
    await addDoc('Passport');
    setAuth({ result: { success: false, error: 'user_cancel' } });
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
    await open();
    expect(screen.getByText('The vault is locked')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Unlock' })).toBeTruthy();
    expect(focus).toHaveBeenCalled();
    expect(focus.mock.calls.every((c) => c[1] === 'focus')).toBe(true);
    expect(screen.getByRole('button', { name: 'Unlock' }).props.accessibilityLabel).toBe('Unlock');
  });
});
