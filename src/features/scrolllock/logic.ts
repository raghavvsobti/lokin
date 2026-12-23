/**
 * Scroll lock: a daily cap on Reels and Shorts, counted per video. The phone side is the
 * `betterish-scroll` module, an Android accessibility service. This is the part with no phone in it:
 * which apps it knows, the settings it hands the service, and reading the counts back.
 */

import { LOOKS, type Look } from '@/features/flame/art';
import type { Mood } from '@/features/flame/mood';

/**
 * A short-video feed Scroll lock can watch. `ids` are the view ids its player goes by inside
 * that app. `shared` are view ids that only show on a video a friend sent. `ask` marks an app
 * where a video is often looked up on purpose.
 */
export type Feed = { key: string; pkg: string; label: string; name: string; ids: readonly string[]; shared: readonly string[]; ask: boolean };

/**
 * The feeds, and how each player is recognised. The ids are the apps' own and can change when
 * Instagram or YouTube ships a redesign. They live here, not in the native code, so a fix goes
 * out as an ordinary update.
 */
export const FEEDS: readonly Feed[] = [
  { key: 'instagram', pkg: 'com.instagram.android', label: 'Instagram Reels', name: 'Reels', ids: ['clips_viewer_view_pager'], shared: ['clips_sent_by', 'reel_viewer_message_composer', 'reply_bar_container_scroll_view', 'sender_username_or_fullname'], ask: false },
  { key: 'youtube', pkg: 'com.google.android.youtube', label: 'YouTube Shorts', name: 'Shorts', ids: ['reel_recycler'], shared: [], ask: true },
];

export const LIMITS = [10, 20, 30, 50, 100] as const;
export const LIMIT_MIN = 1;
export const LIMIT_MAX = 500;

/** What happens past the limit. */
export type Mode = 'strict' | 'medium' | 'easy';
export const MODES: readonly { key: Mode; label: string; line: string }[] = [
  { key: 'strict', label: 'Strict', line: 'Past the limit the player stays shut until tomorrow.' },
  { key: 'medium', label: 'Medium', line: 'Past the limit you wait a minute, then get one more video. Each one makes the next wait a minute longer.' },
  { key: 'easy', label: 'Easy', line: 'Past the limit you get 3 more, every other time you reach the wall.' },
];
export const modeOf = (label: string): Mode => MODES.find((m) => m.label === label)?.key ?? 'strict';

export type LockSettings = {
  on: boolean; limit: number; counter: boolean; feeds: Record<string, boolean>;
  mode: Mode;
  /** Videos a friend sent play free and are not counted. */
  shared: boolean;
  /** YouTube asks "Looking something up?" and lets that one video through. */
  lookup: boolean;
  /** Breathers: a few seconds of cover on coming back, and every few videos once the flame is low. */
  bumps: boolean;
  /** The screen fades as the flame dies. */
  dim: boolean;
  /** A tap on the flame over a Reel opens Flick. */
  ai: boolean;
  /** Funny GIFs saved on this phone for the covers. File paths, no `file://`. */
  gifs: string[];
};

/**
 * What the covers say. Hinglish, on purpose: a joke lands where a lecture bounces off. Each line
 * also does a job. Some name the cost ({min} minutes, {n} videos). Some ask what the last video
 * was, which nobody can answer. Some point at the body: thumb, eyes, water.
 * `{n}` today's count, `{min}` minutes watched, `{visit}` visits today, `{streak}` days.
 */
export const LINES: Record<'wall' | 'bump' | 'enter' | 'trap', readonly string[]> = {
  wall: [
    'Bas kar bhai. Thumb ko bhi chhutti chahiye.',
    'Reels khatam. Zindagi abhi baaki hai.',
    'Algorithm khush hua. Tu nahi.',
    'Aaj ka kota poora. Kal milte hain.',
    'Mummy sahi kehti thi. Phone rakh de.',
    '{n} dekh li. Ek bhi yaad hai? Nahi na.',
    'Dimaag ne resign de diya. Notice period: abhi.',
    'Abe yaar. Phir wall tak aa gaya?',
    'Scroll se pet nahi bharta. Uth ja.',
    'Itna scroll kiya, ab thoda jee bhi le.',
  ],
  bump: [
    'Ruk. Saans le. {n} ho gayi aaj.',
    '{min} minute gaye. Wapas nahi aayenge.',
    'Pichli wali kya thi? Yaad nahi na?',
    'Aankhein hain, treadmill nahi.',
    'Bas ek aur? Yeh line {n} baar bol chuka hai.',
    'Paani pi le. Reel kahin nahi ja rahi.',
    'Flame bujh rahi hai. Tera focus bhi.',
    'Maza aa raha hai, ya bas ungli chal rahi hai?',
  ],
  enter: [
    'Phir aa gaya? Aaj ki visit number {visit}.',
    'Kuch kaam tha, ya bas ungli chal padi?',
    'Wapas? Abhi toh gaya tha.',
    'Bore ho raha hai. Reel uska ilaaj nahi.',
    'Ruk. Sach mein dekhna hai, ya aadat hai?',
  ],
  trap: [
    'Dhoondhne aaya tha, doobne laga.',
    'Ek cheez dekhni thi. Yeh teesri hai.',
  ],
};

/** A typed limit as a whole number in range, or null. */
export function parseLimit(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,4}$/.test(t)) return null;
  const n = Number(t);
  return n >= LIMIT_MIN && n <= LIMIT_MAX ? n : null;
}

export type ServiceShape = { d: string; fill?: string; stroke?: string; sw?: number };
export type ServiceLook = { k: number; disc: string; shapes: ServiceShape[] };
export type ServiceConfig = {
  on: boolean; limit: number; mode: Mode; counter: boolean; shared: boolean; lookup: boolean; bumps: boolean; dim: boolean; ai: boolean;
  lines: Record<string, string[]>;
  gifs: string[];
  apps: { pkg: string; name: string; ids: string[]; shared: string[]; ask: boolean }[];
  looks: Record<Mood, ServiceLook>;
};

/** Betterish's flame in its four moods, as plain path data the service draws over the player. */
export function serviceLooks(wear: Record<Mood, Look> = LOOKS): Record<Mood, ServiceLook> {
  const out = {} as Record<Mood, ServiceLook>;
  for (const mood of Object.keys(wear) as Mood[]) {
    const l = wear[mood];
    out[mood] = { k: l.k, disc: l.disc, shapes: [...l.shapes, ...l.zs].map((s) => ({ ...s })) };
  }
  return out;
}

/** The settings in the shape the service reads. Only the feeds that are switched on go in. */
export function serviceConfig(s: LockSettings, wear?: Record<Mood, Look>): ServiceConfig {
  const apps = FEEDS.filter((f) => s.feeds[f.key] !== false).map((f) => ({ pkg: f.pkg, name: f.name, ids: [...f.ids], shared: [...f.shared], ask: f.ask }));
  const mode: Mode = s.mode === 'medium' || s.mode === 'easy' ? s.mode : 'strict';
  return {
    on: s.on && apps.length > 0, limit: Math.max(LIMIT_MIN, Math.min(LIMIT_MAX, Math.round(s.limit))), mode,
    counter: s.counter, shared: s.shared !== false, lookup: s.lookup !== false, bumps: s.bumps !== false, dim: s.dim !== false, ai: s.ai !== false,
    lines: Object.fromEntries(Object.entries(LINES).map(([k, v]) => [k, [...v]])),
    gifs: Array.isArray(s.gifs) ? s.gifs.filter((g) => typeof g === 'string' && g.startsWith('/')) : [],
    apps, looks: serviceLooks(wear),
  };
}

/**
 * How the flame feels about today's scrolling. It burns down as the count climbs: bright with
 * plenty left, asleep once the day is spent. The service draws the same mood by the same rule.
 */
export function flameOf(total: number, limit: number): { mood: Mood; name: string; line: string } {
  const cap = Math.max(1, limit);
  if (total >= cap) return { mood: 'asleep', name: 'Burnt out', line: 'Your flame is out for today. It lights again tomorrow.' };
  if (total * 4 >= cap * 3) return { mood: 'shivering', name: 'Flickering', line: 'Nearly out. A few more and the wall comes up.' };
  if (total * 5 >= cap * 2) return { mood: 'warm', name: 'Burning down', line: 'Every video takes a little of the flame.' };
  return { mood: 'blazing', name: 'Blazing', line: 'Plenty of flame left. Keep it that way.' };
}

export type DayCount = { day: string; total: number; byFeed: Record<string, number> };
/**
 * `bonus` is how many extra videos the mode handed out today. `trapped` is true once a look-up
 * turned into scrolling. `mins` is watching time today, `visits` how often the player was opened,
 * `streak` the days in a row without going past the limit, today included. `enters` and `swipes`
 * say how the service saw today: times it found the player, and scrolls it took for a new video.
 */
export type Counts = { today: DayCount; week: DayCount[]; bonus: number; trapped: boolean; mins: number; visits: number; streak: number; enters: number; swipes: number };

const whole = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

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
  let bonus = 0;
  let trapped = false;
  let mins = 0;
  let visits = 0;
  let streak = 0;
  let enters = 0;
  let swipes = 0;
  try {
    const o = JSON.parse(json ?? '') as { day?: unknown; days?: unknown; bonus?: unknown; trapped?: unknown; secs?: unknown; visits?: unknown; streak?: unknown; enters?: unknown; swipes?: unknown };
    enters = whole(o.enters);
    swipes = whole(o.swipes);
    bonus = whole(o.bonus);
    mins = Math.floor(whole(o.secs) / 60);
    visits = whole(o.visits);
    streak = whole(o.streak);
    trapped = o.trapped === true;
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
  return { today: week[6]!, week, bonus, trapped, mins, visits, streak, enters, swipes };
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

/** `5 day streak`. Days in a row without going past the limit, today included. */
export function streakLine(streak: number): { title: string; sub: string } {
  if (streak <= 0) return { title: 'Streak burnt', sub: 'You went past the limit today. A new streak starts tomorrow.' };
  return { title: streak === 1 ? '1 day streak' : `${streak} day streak`, sub: 'Days in a row inside your limit. Extra videos past the wall burn it.' };
}

/** `12 videos, 9 min, 4 visits`. What today cost, in plain numbers. */
export function costLine(total: number, mins: number, visits: number): string {
  const parts = [total === 1 ? '1 video' : `${total} videos`];
  if (mins > 0) parts.push(`${mins} min`);
  if (visits > 0) parts.push(visits === 1 ? '1 visit' : `${visits} visits`);
  return parts.join(', ');
}
