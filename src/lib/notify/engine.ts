import * as Notifications from 'expo-notifications';
import { soundChannel } from './sound';
import { isRingRequest, nativeRing, pushRings, toRings } from './ring';
import { ensureActions, runAction } from './actions';
import { AppState, Platform } from 'react-native';

import { inboxAdd, selectUnread, useInbox } from '../inbox';
import { registry } from '../registry';
import { ensureChannels } from './channels';
import { addDays, atMin, dayKey, MIN_MS, type Ms } from '../time';
import { getEnv } from './env';
import { isValidWhen, nextOccurrence } from './expand';
import { handleNotification, LATE_MS, recordToInbox, resetMutes } from './handler';
import { emptyLedger, useLedger, type LedgerRow } from './ledger';
import { openFromNotification, resetOpenState } from './open';
import { readExact, readPermission, resetStatus, setStatus } from './permissions';
import { TEST_PING_ID } from './testping';
import { usePings } from './pings';
import { fingerprint, toTriggers } from './triggers';
import type { OsTrigger, Planner, PingRequest, Problem, ReconcileResult, Snap } from './types';

/** At most this many OS notifications are scheduled (D16). iPhone keeps only 64 pending, so it gets a little less. */
const budgetFor = (): number => (Platform.OS === 'ios' ? 60 : 450);
/** Store changes within this window cause one reconcile. */
const DEBOUNCE_MS = 500;
/** Missed fires added to the Inbox per launch. */
const BACKFILL_MAX = 50;

type Registered = { needs: readonly string[]; plan: Planner };
const planners = new Map<string, Registered>();

/** Register a feature planner. A second call with the same id replaces the first. */
export function registerPlanner(id: string, needs: readonly string[], plan: Planner): void {
  planners.set(id, { needs, plan });
}

/** Remove every planner. Used by tests. */
export function resetPlanners(): void {
  planners.clear();
}

type Collected = { requests: PingRequest[]; invalid: boolean };

/** Run every planner, keep valid requests of kinds that are on. */
function collect(at: Ms): Collected {
  const env = getEnv();
  const on = usePings.getState().on;
  const requests: PingRequest[] = [];
  let invalid = false;
  for (const [id, p] of planners) {
    let out: PingRequest[] = [];
    try {
      out = p.plan(env.snapshot(p.needs) as Snap, at);
    } catch {
      console.warn('NOTIFY_PLANNER_FAIL', id);
      invalid = true;
    }
    for (const r of out) {
      const ok = r.key !== '' && r.title.trim() !== '' && env.isRoute(r.to) && isValidWhen(r.when) && (r.when.type !== 'once' || r.when.at > at);
      if (!ok) invalid = true;
      else if (on[r.kind]) requests.push(r);
    }
  }
  return { requests, invalid };
}

/** The next ring of every request that is on, soonest first. Includes requests the Daily brief folds away. */
export function planPreview(at: Ms = getEnv().now()): { key: string; at: Ms; title: string }[] {
  return collect(at).requests
    .flatMap((r) => {
      const n = nextOccurrence(r, at);
      return n ? [{ key: r.key, at: n.at, title: r.title }] : [];
    })
    .sort((a, b) => a.at - b.at);
}

const IDENTIFIER_PREFIX = 'lokin:';

/** The one-off "Send a test ping" from Pings. It is not planned, so a reconcile must leave it alone. */
const KEEP = new Set([TEST_PING_ID]);

/**
 * What the OS holds: the engine's identifiers, and every other one. The others were scheduled by
 * builds from before the engine (random ids, kept in `notifIds` that the store migrations dropped),
 * or by the deprecated `scheduleDaily`. Nothing tracks them, so they repeat forever next to the
 * engine's own pings: the same alarm or reminder twice.
 */
async function scheduledIds(): Promise<{ ours: Set<string>; foreign: string[] }> {
  const all = (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier);
  const ours = new Set(all.filter((id) => id.startsWith(IDENTIFIER_PREFIX) && !KEEP.has(id)));
  return { ours, foreign: all.filter((id) => !id.startsWith(IDENTIFIER_PREFIX)) };
}

/**
 * Cancel every notification Betterish has scheduled, the engine's and those of the deprecated
 * `scheduleDaily`, and forget the ledger. Used by demo, erase and sign out. Returns how many.
 */
export async function cancelAll(): Promise<number> {
  if (Platform.OS === 'web') return 0;
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Notifications.cancelAllScheduledNotificationsAsync();
  useLedger.setState(emptyLedger());
  return all.length;
}

/** True when the Inbox already holds this ping, delivered on time or up to `LATE_MS` late. */
const inInbox = (key: string, fireAt: Ms): boolean =>
  useInbox.getState().items.some((i) => i.key === key && i.fireAt >= fireAt - MIN_MS && i.fireAt <= fireAt + LATE_MS);

/** Add missed fires to the Inbox: ledger rows whose time passed while the app was closed. */
function backfill(at: Ms): void {
  const on = usePings.getState().on;
  const missed = Object.values(useLedger.getState().rows)
    .filter((r) => r.nextFireAt <= at && on[r.kind] && !inInbox(r.key, r.nextFireAt))
    .sort((a, b) => b.nextFireAt - a.nextFireAt)
    .slice(0, BACKFILL_MAX)
    .reverse();
  for (const r of missed) inboxAdd({ key: r.key, fireAt: r.nextFireAt, kind: r.kind, title: r.title, body: r.body, to: r.to, params: r.params, source: 'backfill' });
}

const rowOf = (t: OsTrigger, at: Ms, params?: Record<string, string>): LedgerRow => ({
  key: t.key, kind: t.kind, title: t.title, body: t.body, to: String((t.content.data as { to?: string }).to ?? 'Inbox'), params,
  fingerprint: fingerprint(t), nextFireAt: t.at, scheduledAt: at,
});

/** Keep the most important triggers that fit in `room` (D16). */
function budget(all: readonly OsTrigger[], room: number): { kept: OsTrigger[]; dropped: string[] } {
  const sorted = [...all].sort((a, b) => a.priority - b.priority || a.at - b.at);
  return { kept: sorted.slice(0, room), dropped: [...new Set(sorted.slice(room).map((t) => t.key))] };
}

const empty = (problems: Problem[]): ReconcileResult => ({ scheduled: 0, cancelled: 0, kept: 0, repairs: 0, dropped: [], problems, nextFire: null });

async function run(reason: string): Promise<ReconcileResult> {
  const env = getEnv();
  const at = env.now();
  const finish = (r: ReconcileResult): ReconcileResult => {
    setStatus({ lastReconcileAt: at, problems: r.problems, nextFire: r.nextFire });
    return r;
  };
  if (Platform.OS === 'web') return finish(empty(['web']));
  if (env.demo()) { if (nativeRing) pushRings([]); return finish({ ...empty(['demo']), cancelled: await cancelAll() }); }
  const permission = await readPermission();
  setStatus({ permission });
  if (permission !== 'granted') return finish(empty(['permission']));
  await ensureChannels();
  await ensureActions();
  const exact = await readExact();
  setStatus({ exact });

  if (reason === 'launch') backfill(at);

  const pings = usePings.getState();
  const collected = collect(at);
  const invalid = collected.invalid;
  // Alarms ring through Betterish's own ringer where the build has it. They leave the notification plan.
  const requests = nativeRing ? collected.requests.filter((r) => !isRingRequest(r)) : collected.requests;
  if (nativeRing) pushRings(toRings(collected.requests.filter(isRingRequest), at, env.tz()));
  const triggers = toTriggers(requests, { at, tz: env.tz(), deviceTz: env.deviceTz(), quiet: env.quiet(), briefOn: pings.briefOn, exact: exact === 'granted', showOnLock: pings.showOnLock, soundChannel });
  const os = await scheduledIds();
  const problems = new Set<Problem>();
  // Orphans from older builds go. One that cannot be cancelled still uses up room: Android refuses an app's 501st alarm.
  let foreign = 0;
  for (const id of os.foreign) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      foreign += 1;
    }
  }
  const { kept: wanted, dropped } = budget(triggers, Math.max(0, budgetFor() - foreign));

  if (invalid) problems.add('invalid-request');
  if (dropped.length) problems.add('budget');
  if (exact === 'denied' && wanted.some((t) => t.wantsExact)) problems.add('exact-denied');

  const desired = new Map(wanted.map((t) => [t.identifier, t]));
  const rows = { ...useLedger.getState().rows };
  const res = { scheduled: 0, cancelled: 0, kept: 0, repairs: 0 };

  const drop = async (id: string) => {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
      delete rows[id];
      res.cancelled += 1;
    } catch {
      console.warn('NOTIFY_CANCEL_FAIL', rows[id]?.kind ?? 'unknown');
      problems.add('schedule-failed');
    }
  };
  for (const id of new Set([...Object.keys(rows), ...os.ours])) if (!desired.has(id)) await drop(id);

  for (const t of wanted) {
    const row = rows[t.identifier];
    const same = row?.fingerprint === fingerprint(t);
    if (same && os.ours.has(t.identifier)) {
      res.kept += 1;
      rows[t.identifier] = { ...row, nextFireAt: t.at };
      continue;
    }
    try {
      if (row || os.ours.has(t.identifier)) await Notifications.cancelScheduledNotificationAsync(t.identifier);
      await Notifications.scheduleNotificationAsync({ identifier: t.identifier, content: t.content, trigger: t.trigger } as Notifications.NotificationRequestInput);
      rows[t.identifier] = rowOf(t, at, (t.content.data as { params?: Record<string, string> }).params);
      res.scheduled += 1;
      if (same) res.repairs += 1;
    } catch {
      console.warn('NOTIFY_SCHEDULE_FAIL', t.kind);
      problems.add('schedule-failed');
      delete rows[t.identifier];
    }
  }
  useLedger.setState({ rows, lastRunAt: at });

  const live = wanted.filter((t) => rows[t.identifier]);
  const next = live.reduce<OsTrigger | null>((m, t) => (!m || t.at < m.at ? t : m), null);
  return finish({ ...res, dropped, problems: [...problems], nextFire: next ? { key: next.key, at: next.at } : null });
}

let running: Promise<ReconcileResult> | null = null;
let queued: Promise<ReconcileResult> | null = null;

function start(reason: string): Promise<ReconcileResult> {
  const p: Promise<ReconcileResult> = run(reason)
    .catch((): ReconcileResult => empty(['schedule-failed']))
    .finally(() => {
      if (running === p) running = null;
    });
  running = p;
  return p;
}

/**
 * Make the OS match what the planners ask for. One run at a time; calls during
 * a run share one follow-up. Never throws.
 */
export function reconcile(reason = 'manual'): Promise<ReconcileResult> {
  if (!running) return start(reason);
  queued ??= running.then(() => {
    queued = null;
    return start(reason);
  });
  return queued;
}

const handled = new Set<string>();

function handleResponse(r: Notifications.NotificationResponse): void {
  const n = r.notification;
  const id = `${n.request.identifier}|${n.date}|${r.actionIdentifier}`;
  if (handled.has(id)) return;
  handled.add(id);
  recordToInbox(n, 'delivered');
  const content = n.request.content as { categoryIdentifier?: string; data?: unknown };
  runAction(content.categoryIdentifier, r.actionIdentifier, content.data);
  openFromNotification(n.request.content.data);
}

/** Forget engine state. Used by tests. */
export function resetEngine(): void {
  running = null;
  queued = null;
  handled.clear();
  resetMutes();
  resetOpenState();
  resetStatus();
}

/** Hydration cap, as for the Gate (D33). */
const HYDRATE_CAP_MS = 2000;

/** Resolves when the ledger has loaded, or after the cap. */
function ledgerHydrated(): Promise<void> {
  return new Promise<void>((resolve) => {
    if (useLedger.persist.hasHydrated()) return resolve();
    const cap = setTimeout(resolve, HYDRATE_CAP_MS);
    const off = useLedger.persist.onFinishHydration(() => {
      clearTimeout(cap);
      off();
      resolve();
    });
  });
}

/** Resolves when the stores the engine writes have loaded, or after the cap. */
function hydrated(): Promise<unknown> {
  return Promise.all([registry.whenHydrated(['inbox', 'pings', 'settings'], HYDRATE_CAP_MS), ledgerHydrated()]);
}

/**
 * Start the engine: handler, channels, listeners, store subscriptions, the
 * midnight timer, and a first reconcile. Call once from the root layout.
 * Returns the stop function.
 */
export function startNotify(): () => void {
  const env = getEnv();
  const stops: (() => void)[] = [];
  let debounce: ReturnType<typeof setTimeout> | undefined;
  let midnight: ReturnType<typeof setTimeout> | undefined;
  // The app icon badge follows the unread count and clears at 0 (START-Gate-20).
  let badge = -1;
  const syncBadge = () => {
    if (Platform.OS === 'web') return;
    const n = selectUnread(useInbox.getState());
    if (n === badge) return;
    badge = n;
    void Promise.resolve(Notifications.setBadgeCountAsync?.(n)).catch(() => undefined);
  };
  const later = () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => void reconcile('store'), DEBOUNCE_MS);
  };
  const armMidnight = () => {
    const tz = env.tz();
    const at = env.now();
    midnight = setTimeout(() => {
      void reconcile('midnight');
      armMidnight();
    }, atMin(addDays(dayKey(at, tz), 1), 0, tz) - at + 1000);
  };

  if (Platform.OS !== 'web') {
    Notifications.setNotificationHandler({ handleNotification });
    void ensureChannels();
    stops.push(Notifications.addNotificationReceivedListener((n) => void recordToInbox(n, 'delivered')).remove);
    stops.push(Notifications.addNotificationResponseReceivedListener(handleResponse).remove);
    // The tap that launched the app waits for the saved settings: read before they load, the person
    // looks signed out and the tap would be dropped (START-Gate-15). Cleared once handled, so a
    // later launch from the icon does not open it again.
    void hydrated()
      .then(() => Notifications.getLastNotificationResponseAsync())
      .then((r) => {
        if (!r) return;
        handleResponse(r);
        void Promise.resolve(Notifications.clearLastNotificationResponseAsync?.()).catch(() => undefined);
      })
      .catch(() => undefined);
  }
  const needs = [...new Set([...planners.values()].flatMap((p) => [...p.needs]).concat('settings'))];
  stops.push(env.subscribe(needs, later), usePings.subscribe(later), useInbox.subscribe(syncBadge));
  const app = AppState.addEventListener('change', (s) => {
    if (s === 'active') void reconcile('active');
  });
  stops.push(() => app.remove());
  armMidnight();
  // Wait for the saved Inbox, switches and ledger: a write before they load would be lost, and a
  // reconcile on an empty ledger would reschedule everything. Then the tray goes to the Inbox
  // before the launch backfill, so a ping the OS showed late is not added twice.
  void hydrated()
    .then(() => (Platform.OS === 'web' ? [] : Notifications.getPresentedNotificationsAsync().catch(() => [])))
    .then((list) => {
      list.forEach((n) => recordToInbox(n, 'tray'));
      syncBadge();
      return reconcile('launch');
    });
  return () => {
    clearTimeout(debounce);
    clearTimeout(midnight);
    stops.forEach((s) => s());
  };
}
