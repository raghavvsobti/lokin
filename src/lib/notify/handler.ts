import type { Notification, NotificationBehavior } from 'expo-notifications';

import { inboxAdd, type InboxItem } from '../inbox';
import { MIN_MS, type Ms } from '../time';
import { getEnv } from './env';
import { isKind, type PingKind } from './kinds';

/** Kinds that show a banner with sound while the app is open. */
const LOUD: ReadonlySet<PingKind> = new Set(['medicine', 'wish', 'alarm', 'task', 'manifest']);
/** Water pours out loud while the app is open, so you know it is water. Zen still hushes it to the list. */
const POUR: ReadonlySet<PingKind> = new Set(['water']);
/** Reminders you set a time for: a banner without sound while the app is open, so they are never missed. */
const BANNER: ReadonlySet<PingKind> = new Set(['habit', 'sip', 'gym', 'calendar', 'zen']);
/** Kinds that keep their sound while something (Zen) mutes the rest. */
const ALWAYS: ReadonlySet<PingKind> = new Set(['medicine', 'wish', 'alarm']);

const muted = new Set<string>();

/** Mute banner sounds while something needs quiet, like Zen. Medicine, wishes and alarms still ring. */
export function muteForeground(reason: string, on: boolean): void {
  if (on) muted.add(reason);
  else muted.delete(reason);
}

/** Clear every mute reason. Used by tests. */
export function resetMutes(): void {
  muted.clear();
}

const KIND_FROM_V1: Record<string, PingKind> = { streak: 'habit' };

function kindOf(raw: unknown): PingKind | null {
  if (typeof raw !== 'string') return null;
  if (isKind(raw)) return raw;
  return KIND_FROM_V1[raw] ?? null;
}

/** The behaviour for a notification that arrives while the app is open (F6.3 item 12). */
export function behaviorFor(kind: PingKind | null): NotificationBehavior {
  const mute = muted.size > 0;
  const loud = kind !== null && LOUD.has(kind);
  const pour = kind !== null && POUR.has(kind) && !mute;
  const sound = pour || (loud && (!mute || ALWAYS.has(kind)));
  const banner = loud || pour || (kind !== null && BANNER.has(kind) && !mute);
  return { shouldShowBanner: banner, shouldShowList: true, shouldPlaySound: sound, shouldSetBadge: false };
}

/**
 * How late the OS may show a ping (inexact delivery, Doze) and still count as its planned slot.
 * The engine's backfill uses the same window, so one ping never lands in the Inbox twice.
 */
export const LATE_MS = 60 * MIN_MS;

/**
 * The fire time an Inbox item records: the planned time when the OS showed it a little late,
 * else the delivery minute (a repeating trigger keeps the `fireAt` of its first ring).
 */
export function fireTimeOf(deliveredAt: Ms, planned: unknown): Ms {
  if (typeof planned === 'number' && deliveredAt >= planned && deliveredAt - planned <= LATE_MS) return planned;
  return Math.round(deliveredAt / MIN_MS) * MIN_MS;
}

/** Write a delivered or tray notification to the Inbox. Duplicates are ignored. */
export function recordToInbox(n: Notification, source: InboxItem['source']): InboxItem | null {
  const content = n.request.content;
  const data = (content.data ?? {}) as Record<string, unknown>;
  const kind = kindOf(data.kind);
  if (!kind) return null;
  const fireAt = fireTimeOf(n.date, data.fireAt);
  const hidden = data.visibility === 'private';
  return inboxAdd({
    key: typeof data.key === 'string' ? data.key : n.request.identifier,
    fireAt,
    kind,
    title: hidden && typeof data.title === 'string' ? data.title : (content.title ?? ''),
    body: hidden && typeof data.body === 'string' ? data.body : (content.body ?? ''),
    to: typeof data.to === 'string' ? data.to : 'Inbox',
    params: data.params && typeof data.params === 'object' ? (data.params as Record<string, string>) : undefined,
    source,
    receivedAt: getEnv().now(),
  });
}

/** The OS foreground handler: decides the behaviour and records the item. */
export async function handleNotification(n: Notification): Promise<NotificationBehavior> {
  recordToInbox(n, 'delivered');
  const raw = (n.request.content.data as Record<string, unknown> | undefined)?.kind;
  return behaviorFor(kindOf(raw));
}
