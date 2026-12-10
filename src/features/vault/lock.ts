/**
 * The vault lock (D29 stays separate: app lock off still leaves the vault locked). Session only state,
 * never saved. The vault is open only while `open` is true and the key is in memory. It locks when the
 * app leaves the screen for longer than the grace period, when it is idle, when the clock jumps back,
 * and on "Lock now". The first frame after a resume never shows a document (`awaitingResume`).
 */
import * as LocalAuthentication from 'expo-local-authentication';
import { AppState, Linking, Platform } from 'react-native';
import { create } from 'zustand';

import { now, type Ms } from '@/lib/time';
import { zero } from './crypto';
import { tmpClear } from './fsio';
import { loadDocs, loadKey } from './secure';
import { isSeedId, seedDoc, useVault } from './store';
import type { AutoLock, VaultDoc } from './types';
import { useVaultDocs } from './docs';
import { adoptLegacy } from './actions';

/** Grace before the vault locks, per setting. `now` locks the moment the app or screen is left. */
export const GRACE_MS: Record<AutoLock, number> = { now: 0, '1m': 60_000, '5m': 300_000 };
/** With "Right away" the idle timer still fires after this long without a touch. */
const IDLE_FOR_NOW_MS = 60_000;
const TICK_MS = 2_000;

export type UnlockResult =
  | { ok: true }
  | { ok: false; reason: 'cancel' | 'lockout' | 'lockout_permanent' | 'no_screen_lock' | 'unreadable' | 'web' | 'failed'; message: string | null };

type Lock = {
  open: boolean;
  /** True from the moment the app leaves the foreground until the resume check has run. */
  awaitingResume: boolean;
  unlockedAt: Ms;
  lastActivityAt: Ms;
  backgroundAt: Ms | null;
  /** How the phone unlocks: 'fingerprint', 'face' or 'screen lock'. */
  method: 'fingerprint' | 'face' | 'screen lock';
  message: string | null;
  needsScreenLock: boolean;
  /** Set when the stored list could not be read with this key. */
  unreadable: boolean;
};

export const useVaultLock = create<Lock>(() => ({
  open: false, awaitingResume: false, unlockedAt: 0, lastActivityAt: 0, backgroundAt: null,
  method: 'fingerprint', message: null, needsScreenLock: false, unreadable: false,
}));

let vk: Uint8Array | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let leaveTimer: ReturnType<typeof setTimeout> | undefined;
let screens = 0;
let unlocking: Promise<UnlockResult> | null = null;

/** The key while unlocked, else null. Callers must not keep it. */
export const vaultKey = (): Uint8Array | null => (useVaultLock.getState().open ? vk : null);

const graceMs = (): number => GRACE_MS[useVault.getState().settings.autoLock];
const idleMs = (): number => graceMs() || IDLE_FOR_NOW_MS;

/** Lock now: zero the key, drop every decrypted document, clear temp copies. */
export function lockVault(): void {
  clearInterval(timer);
  timer = undefined;
  clearTimeout(leaveTimer);
  zero(vk);
  vk = null;
  useVaultDocs.getState().clear();
  try {
    tmpClear();
  } catch {
    // A missing temp folder is the goal state.
  }
  useVaultLock.setState({ open: false, unlockedAt: 0, backgroundAt: null });
}

function check(at: Ms = now()): void {
  const s = useVaultLock.getState();
  if (!s.open) return;
  if (at < s.unlockedAt || at < s.lastActivityAt) return lockVault(); // the clock moved back
  if (at - s.lastActivityAt >= idleMs()) lockVault();
}

function startTicker(): void {
  clearInterval(timer);
  timer = setInterval(() => check(), TICK_MS);
}

/** Any touch inside the vault. Resets the idle timer. */
export function touchVault(): void {
  const s = useVaultLock.getState();
  if (!s.open) return;
  const at = now();
  check(at);
  if (useVaultLock.getState().open) useVaultLock.setState({ lastActivityAt: at });
}

/** AppState changes. Exported so tests and the boot module drive the same code. */
export function onAppState(state: string, at: Ms = now()): void {
  const s = useVaultLock.getState();
  if (state === 'background') {
    useVaultLock.setState({ awaitingResume: s.open, backgroundAt: at });
    if (s.open && graceMs() === 0) lockVault();
  } else if (state === 'active') {
    const away = s.backgroundAt === null ? 0 : at - s.backgroundAt;
    if (s.open && (away >= graceMs() || at < s.backgroundAt!)) lockVault();
    else check(at);
    useVaultLock.setState({ awaitingResume: false, backgroundAt: null });
  }
}

/** A vault screen mounted. Returns what to call when it unmounts. */
export function enterVaultScreen(): () => void {
  screens += 1;
  clearTimeout(leaveTimer);
  return () => {
    screens = Math.max(0, screens - 1);
    if (screens > 0 || !useVaultLock.getState().open) return;
    const grace = graceMs();
    if (grace === 0) lockVault();
    else leaveTimer = setTimeout(() => screens === 0 && lockVault(), grace);
  };
}

let wired = false;
/** Listen to AppState once for the whole app. */
export function wireAutoLock(): void {
  if (wired || !AppState || typeof AppState.addEventListener !== 'function') return;
  wired = true;
  AppState.addEventListener('change', (s) => onAppState(s));
}

async function detect(): Promise<void> {
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync().catch(() => [] as LocalAuthentication.AuthenticationType[]);
  const T = LocalAuthentication.AuthenticationType;
  useVaultLock.setState({ method: types.includes(T.FINGERPRINT) ? 'fingerprint' : types.includes(T.FACIAL_RECOGNITION) ? 'face' : 'screen lock' });
}

const NEEDS_LOCK = 'Set a screen lock to use the vault.';
const KEY_FAIL = 'The vault key could not be read. Try again.';

async function run(): Promise<UnlockResult> {
  if (Platform.OS === 'web') return { ok: false, reason: 'web', message: null };
  await detect();
  const level = await LocalAuthentication.getEnrolledLevelAsync().catch(() => LocalAuthentication.SecurityLevel.NONE);
  if (level === LocalAuthentication.SecurityLevel.NONE) {
    useVaultLock.setState({ message: NEEDS_LOCK, needsScreenLock: true });
    return { ok: false, reason: 'no_screen_lock', message: NEEDS_LOCK };
  }
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Open the vault', cancelLabel: 'Cancel', disableDeviceFallback: false });
  if (!r.success) {
    const e = (r as { error?: string }).error;
    if (e === 'user_cancel' || e === 'system_cancel' || e === 'app_cancel') return { ok: false, reason: 'cancel', message: null };
    if (e === 'not_enrolled' || e === 'passcode_not_set' || e === 'not_available') {
      useVaultLock.setState({ message: NEEDS_LOCK, needsScreenLock: true });
      return { ok: false, reason: 'no_screen_lock', message: NEEDS_LOCK };
    }
    const message = e === 'lockout' ? 'Too many tries. Try again in 30 seconds.' : e === 'lockout_permanent' ? 'Use your screen lock to open it.' : null;
    useVaultLock.setState({ message, needsScreenLock: false });
    return { ok: false, reason: e === 'lockout' || e === 'lockout_permanent' ? e : 'failed', message };
  }
  let got: Awaited<ReturnType<typeof loadKey>>;
  try {
    got = await loadKey();
  } catch {
    // The Keystore did not answer. Try again later; never make a new key over this.
    useVaultLock.setState({ message: KEY_FAIL, needsScreenLock: false });
    return { ok: false, reason: 'failed', message: KEY_FAIL };
  }
  if (!got) {
    useVaultLock.setState({ unreadable: true, message: null });
    return { ok: false, reason: 'unreadable', message: null };
  }
  const { key } = got;
  const loaded = await loadDocs(key);
  if (!loaded.ok) {
    zero(key);
    useVaultLock.setState({ unreadable: true, message: null });
    return { ok: false, reason: 'unreadable', message: null };
  }
  const index = useVault.getState().docs;
  const seeded = index.filter((e) => isSeedId(e.id)).map(seedDoc).filter((d): d is VaultDoc => !!d);
  useVaultDocs.getState().set([...loaded.docs, ...seeded]);
  vk = key;
  if (useVault.getState().docs.some((e) => e.plain)) await adoptLegacy(key).catch(() => undefined);
  const at = now();
  useVaultLock.setState({ open: true, awaitingResume: false, unlockedAt: at, lastActivityAt: at, message: null, needsScreenLock: false, unreadable: false });
  startTicker();
  return { ok: true };
}

/** Ask the phone to confirm, then open the vault. One prompt at a time. */
export function unlockVault(): Promise<UnlockResult> {
  if (useVaultLock.getState().open) return Promise.resolve({ ok: true });
  unlocking ??= run().finally(() => {
    unlocking = null;
  });
  return unlocking;
}

/** Re-ask even when open, before an export. */
export async function reauth(): Promise<boolean> {
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Open the vault', cancelLabel: 'Cancel', disableDeviceFallback: false });
  return r.success;
}

/** Open the Android security settings so the user can set a screen lock. */
export function openSecuritySettings(): void {
  if (Platform.OS === 'android') void Linking.sendIntent('android.settings.SECURITY_SETTINGS').catch(() => Linking.openSettings());
  else void Linking.openSettings();
}

/** Test helper: back to a locked, empty state. */
export function resetVaultLock(): void {
  lockVault();
  screens = 0;
  unlocking = null;
  useVaultLock.setState({ awaitingResume: false, message: null, needsScreenLock: false, unreadable: false, lastActivityAt: 0 });
}
