import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { addDays, atMin, dayKey, inWindow, parseDay, type Min, type Ms } from '@/lib/time';

import { AFFIRM_SLOTS, ANGEL_MINS, affirmationFor, angelTitle } from './affirmations';

/** How many days ahead to plan. Each day is a handful of one-off pings, so this stays well inside the budget. */
const DAYS = 3;

export type AffirmPrefs = { angel: boolean; affirmPerDay: 0 | 3 | 6 };
type Quiet = { on: boolean; from: Min; to: Min };

const dayNumber = (day: string): number => { const p = parseDay(day); return Math.floor(Date.UTC(p.y, p.m - 1, p.d) / 86400000); };

/**
 * Angel-number pings (1:11, 4:44 and 11:11, morning and night) and extra affirmations through the
 * day, each with a short affirmation. Quiet hours drop a ping rather than move it, so the night ones
 * only ring with quiet hours off. Pure.
 */
export function planAffirm(prefs: AffirmPrefs, quiet: Quiet, at: Ms): PingRequest[] {
  const today = dayKey(at);
  const out: PingRequest[] = [];
  const extra = prefs.affirmPerDay ? AFFIRM_SLOTS[prefs.affirmPerDay] : [];
  const slots = [...(prefs.angel ? ANGEL_MINS.map((m) => ({ m, angel: true })) : []), ...extra.map((m) => ({ m, angel: false }))].sort((a, b) => a.m - b.m);
  for (let i = 0; i < DAYS; i++) {
    const day = addDays(today, i);
    const n = dayNumber(day);
    slots.forEach((s, k) => {
      if (quiet.on && inWindow(s.m, quiet.from, quiet.to)) return;
      const when = atMin(day, s.m);
      if (when <= at) return;
      const line = affirmationFor(n, k, slots.length);
      out.push({
        key: `manifest:${s.angel ? 'angel' : 'affirm'}${s.m}:${day}`,
        kind: 'manifest',
        ownerId: `${s.angel ? 'angel' : 'affirm'}${s.m}`,
        when: { type: 'once', at: when },
        title: s.angel ? angelTitle(s.m) : line,
        body: s.angel ? line : 'Say it once, slowly. Then believe it.',
        to: 'Manifest',
        // Angel times land on the minute. The rest can drift a little.
        exact: s.angel,
      });
    });
  }
  return out;
}

registerPlanner('affirm', ['nudges', 'settings'], (snap: Snap, at) => {
  const n = snap.nudges as Partial<AffirmPrefs> | undefined;
  const st = snap.settings as { quietOn?: boolean; quietFromMin?: Min; quietToMin?: Min } | undefined;
  return planAffirm(
    { angel: n?.angel ?? true, affirmPerDay: n?.affirmPerDay ?? 3 },
    { on: st?.quietOn ?? false, from: st?.quietFromMin ?? 1320, to: st?.quietToMin ?? 360 },
    at,
  );
});
