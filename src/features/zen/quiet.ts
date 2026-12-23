/**
 * Quiet Zen: what to offer before a session and what to give back after it.
 * Android lets an app turn Do Not Disturb on and off once the person grants access. It never lets
 * an app switch airplane mode, so that is only offered as a shortcut to the system screen.
 * iPhone and web can do neither, so they offer nothing.
 */

export type QuietState = { platform: string; hasDndAccess: boolean; dndOn: boolean; airplaneOn: boolean };

export type QuietPlan = {
  /** Show the "Go quiet first?" sheet at all. */
  show: boolean;
  /** none: not here. needs-access: ask for access first. turn-on: Betterish can turn it on. already-on: nothing to do. */
  dnd: 'none' | 'needs-access' | 'turn-on' | 'already-on';
  /** none: not here. offer: show "Open airplane mode". already-on: nothing to offer. */
  airplane: 'none' | 'offer' | 'already-on';
};

export function quietPlan(s: QuietState): QuietPlan {
  if (s.platform !== 'android') return { show: false, dnd: 'none', airplane: 'none' };
  const dnd = s.dndOn ? 'already-on' : s.hasDndAccess ? 'turn-on' : 'needs-access';
  const airplane = s.airplaneOn ? 'already-on' : 'offer';
  return { show: dnd !== 'already-on' || airplane !== 'already-on', dnd, airplane };
}

/** What Betterish or the person changed for this session, kept in memory only. */
export type Mem = { dndWasOff: boolean; airplaneWasOff: boolean };

let mem: Mem = { dndWasOff: false, airplaneWasOff: false };

export const quietMem = {
  get: (): Mem => mem,
  /** Keeps what an earlier start already turned on. */
  note: (patch: Partial<Mem>): void => { mem = { dndWasOff: mem.dndWasOff || !!patch.dndWasOff, airplaneWasOff: mem.airplaneWasOff || !!patch.airplaneWasOff }; },
  clear: (): void => { mem = { dndWasOff: false, airplaneWasOff: false }; },
  /** True when something is left to give back. */
  pending: (): boolean => mem.dndWasOff || mem.airplaneWasOff,
};

export type RestorePlan = { ask: boolean; dnd: boolean; airplane: boolean };

/**
 * After the session: give back only what was off when it started. Do Not Disturb is asked about when
 * Betterish turned it on and it is still on. Airplane mode is offered when it was off at the start and
 * is on now, because the person flipped it for this session.
 */
export function restorePlan(m: Mem, now: { dndOn: boolean; airplaneOn: boolean }): RestorePlan {
  const dnd = m.dndWasOff && now.dndOn;
  const airplane = m.airplaneWasOff && now.airplaneOn;
  return { ask: dnd || airplane, dnd, airplane };
}
