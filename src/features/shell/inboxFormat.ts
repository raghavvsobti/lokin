import { formatDay, formatTime } from '@/lib/format';
import { dayBucket, type InboxItem } from '@/lib/inbox';
import { registry } from '@/lib/registry';
import { dayKey, diffDays, minOf, weekday, type Day, type Ms } from '@/lib/time';

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/** "now", "9:40 pm", "Yesterday", "Sun", "12 Dec". */
export function whenLabel(at: Ms, nowMs: Ms, tz?: string): string {
  if (nowMs - at < 60_000 && nowMs >= at) return 'now';
  const age = diffDays(dayKey(at, tz), dayKey(nowMs, tz));
  if (age <= 0) return formatTime(minOf(at, tz));
  if (age === 1) return 'Yesterday';
  if (age <= 6) return WEEK[weekday(dayKey(at, tz))];
  return formatDay(dayKey(at, tz), 'short');
}

/** The four groups of the list, in order. */
export const BUCKETS = [
  { id: 'today', title: 'Today' },
  { id: 'yesterday', title: 'Yesterday' },
  { id: 'week', title: 'Earlier this week' },
  { id: 'earlier', title: 'Earlier' },
] as const;

/** Live items, newest first, split into the day groups. Empty groups are left out. */
export function groupItems(items: readonly InboxItem[], today: Day): { id: string; title: string; items: InboxItem[] }[] {
  const live = items.filter((i) => i.deletedAt === null).sort((a, b) => b.receivedAt - a.receivedAt);
  return BUCKETS.map((b) => ({ ...b, items: live.filter((i) => dayBucket(i, today) === b.id) })).filter((g) => g.items.length > 0);
}

/** True when a live record with this id exists in any store. Used to say "That item is gone." */
export function recordExists(id: string): boolean {
  const seen = (v: unknown, depth: number): boolean => {
    if (!v || typeof v !== 'object' || depth > 4) return false;
    if (Array.isArray(v)) return v.some((x) => seen(x, depth + 1));
    const o = v as Record<string, unknown>;
    if (o.id === id) return o.deletedAt == null;
    return Object.values(o).some((x) => seen(x, depth + 1));
  };
  // The Inbox holds the id in its own `params`, so it cannot be part of the search.
  const { inbox: _inbox, ...stores } = registry.snapshotAll();
  void _inbox;
  return seen(stores, 0);
}
