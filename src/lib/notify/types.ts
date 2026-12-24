import type { Day, Min, Ms, Weekday } from '../time';
import type { ChannelId, PingKind } from './kinds';

export type { Day, Min, Ms, Weekday };

/**
 * A read only view of every store a planner asked for.
 * TODO(consolidate): replace with F5 `Snap` from `src/lib/stats.ts`.
 */
export type Snap = Readonly<Record<string, unknown>>;

/** When a request rings. Months run 1 to 12, `monthly.day` 29 to 31 clamps to month end. */
export type When =
  | { type: 'once'; at: Ms }
  | { type: 'daily'; min: Min }
  | { type: 'weekly'; days: readonly Weekday[]; min: Min }
  | { type: 'monthly'; day: number; min: Min }
  | { type: 'yearly'; month: number; day: number; min: Min; feb29?: 'feb28' | 'mar1'; tz?: string }
  | { type: 'interval'; fromMin: Min; toMin: Min; gapMin: number; days?: readonly Weekday[] };

/** What a feature planner asks for. */
export type PingRequest = {
  /** `${kind}:${ownerId}:${slot}`, stable across runs. */
  key: string;
  kind: PingKind;
  ownerId: string;
  when: When;
  /** Days with no occurrence (holiday, paused, goal reached). */
  skip?: readonly Day[];
  title: string;
  body: string;
  /** Lock screen text. Required for medicine and wish. */
  publicTitle?: string;
  /** Artboard route name. */
  to: string;
  params?: Record<string, string>;
  channel?: ChannelId;
  quiet?: 'respect' | 'bypass';
  exact?: boolean;
  digest?: boolean;
  priority?: number;
  /** Next occurrence only. */
  followUps?: { gapMin: number; times: number };
  category?: 'habit' | 'reminder' | 'medicine';
  /** What an alarm is for (`gym`, `water`): the ring screen picks its line and roasts by it. */
  topic?: string;
  /** The person's own line for the ring screen. */
  line?: string;
  /** A sound of its own on Android: its address and name. Without one it plays the channel's sound. */
  sound?: string;
  soundName?: string;
  /** Text for each follow up in turn, in place of `body`. */
  followBodies?: readonly string[];
};

/** A pure function from the stores a feature needs to its requests. */
export type Planner = (snap: Snap, at: Ms) => PingRequest[];

/** One ring of a request. */
export type Occurrence = { key: string; at: Ms; req: PingRequest };

/** Quiet hours, half open, may span midnight. */
export type QuietCfg = { on: boolean; from: Min; to: Min };

/** A request turned into what the OS gets, plus what the engine needs to rank it. */
export type OsTrigger = {
  identifier: string;
  trigger: Record<string, unknown>;
  content: Record<string, unknown>;
  /** The request key (or `digest:quiet:<Day>`). */
  key: string;
  kind: PingKind;
  priority: number;
  /** Next fire. */
  at: Ms;
  title: string;
  body: string;
  wantsExact: boolean;
};

/** Context for `toTriggers`. */
export type TriggerCtx = {
  at: Ms;
  /** Active zone (D35). */
  tz: string;
  /** The phone's zone. Defaults to the real one. */
  deviceTz?: string;
  quiet: QuietCfg;
  briefOn: boolean;
  exact: boolean;
  /** The channel that plays a sound, or null when the phone does not have it. */
  soundChannel?: (uri: string, name: string) => string | null;
  /** Show medicine and wish text on the lock screen. Default false. */
  showOnLock?: boolean;
};

/** Things that can be wrong with scheduling. */
export type Problem = 'web' | 'permission' | 'exact-denied' | 'budget' | 'demo' | 'schedule-failed' | 'invalid-request';

/** The outcome of one `reconcile`. */
export type ReconcileResult = {
  scheduled: number;
  cancelled: number;
  kept: number;
  /** Re-added after the OS lost them. */
  repairs: number;
  /** Keys dropped by the budget. */
  dropped: string[];
  problems: Problem[];
  nextFire: { key: string; at: Ms } | null;
};

/** What Settings and banners read. */
export type NotifyStatus = {
  permission: 'granted' | 'denied' | 'blocked' | 'undetermined';
  exact: 'granted' | 'denied' | 'n/a';
  lastReconcileAt: Ms | null;
  problems: Problem[];
  nextFire: { key: string; at: Ms } | null;
};
