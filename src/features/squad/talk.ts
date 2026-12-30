import { AppState, PermissionsAndroid, Platform } from 'react-native';

import { BetterishTalk } from '../../../modules/betterish-talk/src';

import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { DAY_MS, now as clockNow } from '@/lib/time';

import { contactNamesFor } from './contacts';
import { livePeople, lostTrack, TRACK_OFF, useSquad, type AutoBatch, type CallApp, type Track } from './store';
import { numbersOf } from './links';
import { buildRoster, match, suggestKey } from './talk-match';

/** Android with the module in the build. Web, iOS and older APKs show nothing about tracking. */
export const canTrack = Platform.OS === 'android' && BetterishTalk !== null;

/** How far back the first read goes. */
const FIRST_READ_MS = 30 * DAY_MS;
/** Calls older than this never become "Add to Squad?" cards. */
const SUGGEST_FROM_MS = 7 * DAY_MS;
const APPS: readonly string[] = ['phone', 'whatsapp', 'botim'];

let running: Promise<void> | null = null;

/** Read new calls and texts from the phone into Squad. Safe to call often: one read runs at a time. */
export function syncTalk(): Promise<void> {
  running ??= run().finally(() => { running = null; });
  return running;
}

async function run(): Promise<void> {
  const T = BetterishTalk;
  if (!canTrack || !T) return;
  if ((await registry.whenHydrated(['squad', 'settings'] as never, 3000)) !== 'ok') return;
  const set = useSettings.getState();
  // Sample data shows made-up people: real calls are never matched to them.
  const on = set.onboarded && !set.demo;
  // Once only: after this the switches are always written down, so a later erase or sign-in never turns them on.
  if (useSquad.getState().track === undefined && !set.demo) {
    useSquad.getState().setTrack((on ? lostTrack(useSquad.getState(), T.status()) : null) ?? TRACK_OFF);
  }
  const sq = useSquad.getState();
  const track: Track = { ...TRACK_OFF, ...sq.track };
  T.setOptions(JSON.stringify({ calls: on && track.calls, apps: on && track.apps, texts: on && track.texts, suggest: on && track.suggest }));
  if (!on || !(track.calls || track.apps || track.texts)) { T.drain(); return; }

  const people = livePeople(sq);
  const phones = people.flatMap(numbersOf).map((n) => n.replace(/\D/g, '').slice(-9)).filter((x) => x.length >= 7);
  const names = await contactNamesFor(phones).catch(() => ({}));
  const roster = buildRoster(people, names);
  T.setRoster(JSON.stringify(roster));

  const now = clockNow();
  const b: AutoBatch = { calls: [], texts: [], suggestions: [] };
  const suggest = (name: string | null | undefined, phone: string | undefined, at: number, dur: number, app: CallApp) => {
    if (!track.suggest || !name || dur < 60 || now - at > SUGGEST_FROM_MS) return;
    b.suggestions.push({ key: suggestKey(name, phone), name: name.trim(), ...(phone ? { phone } : {}), at, durationSec: dur, app });
  };

  const st = T.status();
  if (track.calls && st.callLog) {
    const rows = await T.readCalls(track.callsSync ?? now - FIRST_READ_MS);
    for (const r of rows) {
      const who = match(roster, r.name, r.number);
      if (who) b.calls.push({ key: `phone:${r.id}`, personId: who.id, at: r.at, app: 'phone', durationSec: r.dur, dir: r.dir });
      else suggest(r.name, r.number, r.at, r.dur, 'phone');
    }
    b.callsSync = rows.length ? Math.max(...rows.map((r) => r.at)) : (track.callsSync ?? now - FIRST_READ_MS);
  }
  if (track.texts && st.sms) {
    const rows = await T.readSms(track.smsSync ?? now - FIRST_READ_MS);
    for (const r of rows) {
      const who = match(roster, null, r.number);
      if (who) b.texts.push({ key: `sms:${r.id}`, personId: who.id, at: r.at, app: 'sms' });
    }
    b.smsSync = rows.length ? Math.max(...rows.map((r) => r.at)) : (track.smsSync ?? now - FIRST_READ_MS);
  }
  let queued: unknown = [];
  try { queued = JSON.parse(T.drain()); } catch { queued = []; }
  for (const e of Array.isArray(queued) ? (queued as Record<string, unknown>[]) : []) {
    const app = String(e.app);
    const at = Number(e.at);
    if (!Number.isFinite(at)) continue;
    if (e.t === 'call' && APPS.includes(app)) {
      const dur = Number(e.dur) || 0;
      const pid = typeof e.pid === 'string' ? e.pid : null;
      if (pid) b.calls.push({ key: String(e.key), personId: pid, at, app: app as CallApp, durationSec: dur, ...(e.video ? { video: true } : {}), ...(e.dir === 'in' || e.dir === 'out' ? { dir: e.dir } : {}) });
      else if (!match(roster, String(e.name ?? ''), typeof e.phone === 'string' ? e.phone : null)) suggest(String(e.name ?? ''), typeof e.phone === 'string' ? e.phone : undefined, at, dur, app as CallApp);
    } else if (e.t === 'text' && (app === 'whatsapp' || app === 'botim') && typeof e.pid === 'string') {
      b.texts.push({ key: String(e.key), personId: e.pid, at, app });
    }
  }
  b.skips = T.skips();
  b.drop = (sq.suggest ?? []).filter((g) => match(roster, g.name, g.phone)).map((g) => g.key);
  useSquad.getState().addAuto(b);
}

/** Ask Android for what a switch needs. Returns false when the person said no. */
export async function askFor(kind: 'calls' | 'texts'): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const P = PermissionsAndroid.PERMISSIONS;
  const must = kind === 'calls' ? [P.READ_CALL_LOG, P.READ_PHONE_STATE] : [P.READ_SMS];
  // The note after a call is a notification. Saying no to it still keeps the log.
  const all = Number(Platform.Version) >= 33 ? [...must, P.POST_NOTIFICATIONS] : must;
  const r = await PermissionsAndroid.requestMultiple(all as typeof must);
  return must.every((x) => r[x] === PermissionsAndroid.RESULTS.GRANTED);
}

if (typeof jest === 'undefined' && canTrack) {
  void syncTalk();
  // Leaving Betterish also sends the latest Squad roster, so a call right after adding someone still matches.
  AppState.addEventListener('change', (s) => { if (s === 'active' || s === 'background') void syncTalk(); });
}
