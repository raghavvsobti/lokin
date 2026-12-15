import type { InboxItem } from '@/lib/inbox';
import { dayKey, MIN_MS } from '@/lib/time';

import type { Answered } from './store';

/** Open a ping within this long of its ring and it counts as answered. */
export const ANSWER_WINDOW_MS = 30 * MIN_MS;

/** The pings that carry a tone: heads-ups, the evening and streak ones, golden hour, calls, water and the journal. */
const TONED = /^(habit:|squad:[^:]+:call|water:|journal:evening)/;

/**
 * Pings the person opened within 30 minutes of the ring. One entry for each ping, on the day it was
 * opened. The Inbox holds the open time (the notify engine writes it when a tap opens the app), so
 * nothing here listens to the OS.
 */
export function answeredFrom(items: readonly InboxItem[]): Answered[] {
  return items.flatMap((i) => {
    if (i.deletedAt !== null || i.openedAt === null || !TONED.test(i.key)) return [];
    const wait = i.openedAt - i.fireAt;
    if (wait < 0 || wait > ANSWER_WINDOW_MS) return [];
    return [{ day: dayKey(i.openedAt), kind: i.kind, key: i.key, at: i.openedAt }];
  });
}

/** The entries of `list` not yet in `have`. A ping counts once for each day. */
export function freshAnswered(have: readonly Answered[], list: readonly Answered[]): Answered[] {
  const seen = new Set(have.map((a) => `${a.key}|${a.day}`));
  return list.filter((a) => !seen.has(`${a.key}|${a.day}`));
}
