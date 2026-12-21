/**
 * Scroll lock: a daily cap on Reels and Shorts, counted per video. The phone side is the
 * `lokin-scroll` module, an Android accessibility service. This is the part with no phone in it:
 * which apps it knows, the settings it hands the service, and reading the counts back.
 */

/** A short-video feed Scroll lock can watch. `ids` are the view ids its player goes by inside that app. */
export type Feed = { key: string; pkg: string; label: string; name: string; ids: readonly string[] };

/**
 * The feeds, and how each player is recognised. The ids are the apps' own and can change when
 * Instagram or YouTube ships a redesign. They live here, not in the native code, so a fix goes
 * out as an ordinary update.
 */
export const FEEDS: readonly Feed[] = [
  { key: 'instagram', pkg: 'com.instagram.android', label: 'Instagram Reels', name: 'Reels', ids: ['clips_viewer_view_pager'] },
  { key: 'youtube', pkg: 'com.google.android.youtube', label: 'YouTube Shorts', name: 'Shorts', ids: ['reel_recycler'] },
];

export const LIMITS = [10, 20, 30, 50, 100] as const;
export const LIMIT_MIN = 1;
export const LIMIT_MAX = 500;

export type LockSettings = { on: boolean; limit: number; counter: boolean; feeds: Record<string, boolean> };

/** A typed limit as a whole number in range, or null. */
export function parseLimit(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,4}$/.test(t)) return null;
  const n = Number(t);
  return n >= LIMIT_MIN && n <= LIMIT_MAX ? n : null;
}

/** The settings in the shape the service reads. Only the feeds that are switched on go in. */
export function serviceConfig(s: LockSettings): { on: boolean; limit: number; counter: boolean; apps: { pkg: string; name: string; ids: string[] }[] } {
  const apps = FEEDS.filter((f) => s.feeds[f.key] !== false).map((f) => ({ pkg: f.pkg, name: f.name, ids: [...f.ids] }));
  return { on: s.on && apps.length > 0, limit: Math.max(LIMIT_MIN, Math.min(LIMIT_MAX, Math.round(s.limit))), counter: s.counter, apps };
}

export type DayCount = { day: string; total: number; byFeed: Record<string, number> };
export type Counts = { today: DayCount; week: DayCount[] };

const dayBefore = (day: string, n: number): string => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

/**
 * The service's counts (`{ day, days: { [day]: { [pkg]: n } } }` as JSON) as today plus the six
 * days before it, oldest first. Anything unreadable is a week of zeros: a broken count must never
 * break the screen. `fallbackDay` is today when the JSON does not say.
 */
export function readCounts(json: string | null | undefined, fallbackDay: string): Counts {
  let day = fallbackDay;
  let days: Record<string, Record<string, unknown>> = {};
  try {
    const o = JSON.parse(json ?? '') as { day?: unknown; days?: unknown };
    if (typeof o.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.day)) day = o.day;
    if (o.days && typeof o.days === 'object') days = o.days as typeof days;
  } catch { /* zeros */ }
  const one = (d: string): DayCount => {
    const raw = days[d] && typeof days[d] === 'object' ? days[d]! : {};
    const byFeed: Record<string, number> = {};
    let total = 0;
    for (const [pkg, v] of Object.entries(raw)) {
      const n = typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
      if (!n) continue;
      const key = FEEDS.find((f) => f.pkg === pkg)?.key ?? pkg;
      byFeed[key] = (byFeed[key] ?? 0) + n;
      total += n;
    }
    return { day: d, total, byFeed };
  };
  const week = [6, 5, 4, 3, 2, 1, 0].map((n) => one(dayBefore(day, n)));
  return { today: week[6]!, week };
}

/** The big line: how today stands against the limit. A count past the limit shows as the limit. */
export function standing(total: number, limit: number): { used: number; left: number; spent: boolean; line: string } {
  const used = Math.min(total, limit);
  const spent = total >= limit;
  const left = Math.max(0, limit - total);
  return { used, left, spent, line: spent ? 'Spent for today. Opens again tomorrow.' : left === 1 ? '1 left today' : `${left} left today` };
}

/** `3 Reels, 9 Shorts`, biggest first. Empty with nothing scrolled. */
export function split(byFeed: Record<string, number>): string {
  return Object.entries(byFeed)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([key, n]) => `${n} ${FEEDS.find((f) => f.key === key)?.name ?? key}`)
    .join(', ');
}
