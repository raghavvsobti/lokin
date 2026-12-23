import * as Notifications from 'expo-notifications';

import { dayKey, deviceTz as phoneTz, inWindow, type Ms } from '../time';
import { chainSpec, expand, nextOccurrence } from './expand';
import { KINDS, type ChannelId, type PingKind } from './kinds';
import { applyQuiet, bypassesQuiet, summaryContent } from './quiet';
import type { Occurrence, OsTrigger, PingRequest, TriggerCtx } from './types';

const T = Notifications.SchedulableTriggerInputTypes;

/** The OS channel id for a family. A behaviour change ships a new `_v2` id (D15). */
export const channelIdOf = (c: ChannelId): string => `${c}_v1`;

const channelOf = (r: PingRequest): ChannelId => r.channel ?? KINDS[r.kind].channel;
const digestOf = (r: PingRequest): boolean => r.digest ?? KINDS[r.kind].digest;
const exactOf = (r: PingRequest): boolean => r.exact ?? KINDS[r.kind].exact;
const priorityOf = (r: PingRequest): number => r.priority ?? KINDS[r.kind].priority;

/** Expo weekdays run Sunday = 1. Ours run Monday = 0 (D36). */
export const expoWeekday = (d: number): number => ((d + 1) % 7) + 1;

const PRIORITY: Record<ChannelId, string> = { alarm: 'max', alarm_novib: 'max', medicine: 'max', reminder: 'high', digest: 'default', silent: 'low', water: 'high' };

/** The pouring sound water pings use. Android plays the channel's sound, iOS reads it off each ping. */
export const WATER_SOUND = 'pour.wav';

/** Kinds whose text stays off the lock screen unless the user allows it (F6.3 item 11). */
const PRIVATE_KINDS: ReadonlySet<PingKind> = new Set(['medicine', 'wish']);
/** Lock screen title when a planner forgot `publicTitle`. Never the medicine name. */
const PUBLIC_FALLBACK = 'Reminder';

/** Content for the OS, with lock screen privacy for medicine and wishes. */
function contentOf(r: PingRequest, fireAt: Ms, ctx: TriggerCtx): Record<string, unknown> {
  const channel = channelOf(r);
  const hide = PRIVATE_KINDS.has(r.kind) && !ctx.showOnLock;
  return {
    title: hide ? (r.publicTitle?.trim() || PUBLIC_FALLBACK) : r.title,
    body: hide ? '' : r.body,
    data: { key: r.key, kind: r.kind, to: r.to, params: r.params, fireAt, ...(hide ? { visibility: 'private', title: r.title, body: r.body } : {}) },
    sound: channel === 'silent' ? false : channel === 'water' ? WATER_SOUND : 'default',
    priority: PRIORITY[channel],
    ...(r.category ? { categoryIdentifier: r.category } : {}),
  };
}

/** Short stable hash of a string (FNV-1a, 32 bit, hex). */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const fingerprintOf = (identifier: string, trigger: unknown, content: Record<string, unknown>): string => {
  const { data, ...rest } = content as { data: Record<string, unknown> };
  const { fireAt: _fireAt, ...stable } = data;
  return hash(JSON.stringify({ trigger, rest, stable, identifier }));
};

/** The hash of what the OS would show and when. The ledger compares it to decide keep or replace. */
export const fingerprint = (t: OsTrigger): string => fingerprintOf(t.identifier, t.trigger, t.content);

function build(r: PingRequest, identifier: string, trigger: Record<string, unknown>, at: Ms, ctx: TriggerCtx): OsTrigger {
  const wantsExact = exactOf(r);
  const own = r.sound && channelOf(r) !== 'silent' ? ctx.soundChannel?.(r.sound, r.soundName ?? '') : null;
  const full = { ...trigger, channelId: own ?? channelIdOf(channelOf(r)), ...(wantsExact && ctx.exact ? { delivery: 'alarmClock' } : {}) };
  return { identifier: `lokin:${identifier}`, trigger: full, content: contentOf(r, at, ctx), key: r.key, kind: r.kind, priority: priorityOf(r), at, title: r.title, body: r.body, wantsExact };
}

const dateTrigger = (o: Occurrence, ctx: TriggerCtx): OsTrigger => build(o.req, o.key, { type: T.DATE, date: o.at }, o.at, ctx);

/** One repeating OS trigger per request, when the request is simple enough. Otherwise null. */
function native(r: PingRequest, ctx: TriggerCtx, deviceTz: string): OsTrigger[] | null {
  const w = r.when;
  if (w.type === 'once' || w.type === 'interval' || r.skip?.length || r.followUps) return null;
  if (ctx.tz !== deviceTz || (w.type === 'yearly' && w.tz && w.tz !== deviceTz)) return null;
  if (ctx.quiet.on && !bypassesQuiet(r) && inWindow(w.min, ctx.quiet.from, ctx.quiet.to)) return null;
  if (w.type === 'monthly' && w.day > 28) return null;
  if (w.type === 'yearly' && w.month === 2 && w.day === 29) return null;
  const next = nextOccurrence(r, ctx.at, ctx.tz);
  if (!next) return null;
  const hm = { hour: Math.floor(w.min / 60), minute: w.min % 60 };
  switch (w.type) {
    case 'daily':
      return [build(r, r.key, { type: T.DAILY, ...hm }, next.at, ctx)];
    case 'weekly':
      return w.days.map((d) => build(r, `${r.key}#${d}`, { type: T.WEEKLY, weekday: expoWeekday(d), ...hm }, nextOccurrence({ ...r, when: { ...w, days: [d] } }, ctx.at, ctx.tz)?.at ?? next.at, ctx));
    case 'monthly':
      return [build(r, r.key, { type: T.MONTHLY, day: w.day, ...hm }, next.at, ctx)];
    case 'yearly':
      return [build(r, r.key, { type: T.YEARLY, month: w.month - 1, day: w.day, ...hm }, next.at, ctx)];
  }
}

/**
 * Turn requests into what the OS gets. Simple repeating requests become one
 * native repeating trigger. Everything else becomes dated triggers for the next
 * days, with quiet hours folded into one summary per window (F6.3 items 5 to 7).
 */
export function toTriggers(reqs: readonly PingRequest[], ctx: TriggerCtx): OsTrigger[] {
  const deviceTz = ctx.deviceTz ?? phoneTz();
  const out: OsTrigger[] = [];
  const chain: Occurrence[] = [];
  for (const r of reqs) {
    // The Brief is what digest kinds fold into, so it always rings itself.
    if (ctx.briefOn && digestOf(r) && r.kind !== 'brief') continue;
    try {
      const repeating = native(r, ctx, deviceTz);
      if (repeating) out.push(...repeating);
      else {
        const spec = chainSpec(r.when);
        chain.push(...expand(r, ctx.at, spec.horizonDays, { tz: ctx.tz, max: spec.max }));
      }
    } catch {
      // One bad request (a zone Hermes cannot resolve) must not cost every other ping.
      console.warn('NOTIFY_REQUEST_FAIL', r.kind);
    }
  }
  const { ring, summaries } = applyQuiet(chain, ctx.quiet, ctx.tz);
  out.push(...ring.map((o) => dateTrigger(o, ctx)));
  for (const s of summaries) {
    const { title, body } = summaryContent(s.items);
    const key = `digest:quiet:${dayKey(s.at, ctx.tz)}`;
    const req: PingRequest = { key, kind: 'brief', ownerId: 'quiet', when: { type: 'once', at: s.at }, title, body, to: 'Inbox', channel: 'digest', quiet: 'bypass', priority: 10 };
    out.push(dateTrigger({ key, at: s.at, req }, ctx));
  }
  return out.sort((a, b) => a.at - b.at);
}
