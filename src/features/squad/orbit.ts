import type { Entry } from './roster';

/**
 * The orbit at the top of Squad: you in the middle, your people around you. The ring says how long it
 * has been: just spoke is close, late is far out. Pure, so where everyone sits is easy to test.
 */

export type Zone = 'fresh' | 'soon' | 'late';
/** Closest to you first. */
export const ZONES: readonly Zone[] = ['fresh', 'soon', 'late'];
/** How many people each ring holds before it gets crowded. The late ones matter most. */
const MOST: Record<Zone, number> = { late: 6, soon: 4, fresh: 4 };

/** Which ring someone is on. Null when there is nothing to go by: no call gap and no call logged. */
export function zoneOf(e: Pick<Entry, 'due' | 'frac'>): Zone | null {
  if (e.frac === undefined) return null;
  if (e.due !== null && e.due <= 0) return 'late';
  return e.frac < 0.5 ? 'fresh' : 'soon';
}

export type Orbiter = { e: Entry; zone: Zone };

/** Who is on the orbit, most late first, and how many late people did not fit. */
export function pickOrbit(entries: Iterable<Entry>): { list: Orbiter[]; more: number } {
  const by: Record<Zone, Entry[]> = { late: [], soon: [], fresh: [] };
  for (const e of entries) { const z = zoneOf(e); if (z) by[z].push(e); }
  const name = (a: Entry, b: Entry) => a.p.name.localeCompare(b.p.name);
  by.late.sort((a, b) => a.due! - b.due! || Number(!!b.p.phone) - Number(!!a.p.phone) || name(a, b));
  by.soon.sort((a, b) => (a.due ?? 999) - (b.due ?? 999) || name(a, b));
  by.fresh.sort((a, b) => a.frac! - b.frac! || name(a, b));
  return {
    list: (['late', 'soon', 'fresh'] as const).flatMap((zone) => by[zone].slice(0, MOST[zone]).map((e) => ({ e, zone }))),
    more: Math.max(0, by.late.length - MOST.late),
  };
}

/** How big a face is on each ring. The ones you owe a call are the biggest. */
export const FACE: Record<Zone, number> = { late: 46, soon: 40, fresh: 36 };
/** Room for the first name under a face. */
export const NAME_H = 15;
const NAME_W = 54;
export const YOU = 54;

/** The three rings in a stage `w` by `h`: half widths and half heights around the middle. */
export function rings(w: number, h: number): Record<Zone, { rx: number; ry: number }> {
  const ry = h / 2 - 38;
  // On a desk the stage is very wide. Past this the rings go flat and stop looking like an orbit.
  const rx = Math.min(w / 2 - 32, ry * 2.1);
  return { fresh: { rx: rx * 0.57, ry: ry * 0.54 }, soon: { rx: rx * 0.79, ry: ry * 0.78 }, late: { rx, ry } };
}

export type Spot = { id: string; zone: Zone; /** Where on the ring, in radians. 0 is to the right, down is positive. */ at: number; x: number; y: number };

const STEPS = 90;
const TURN = Math.PI * 2;
/** Each new face starts looking this far round from the last, so a ring fills evenly. */
const GOLDEN = 2.39996;

/** The shorter way round between two angles. */
const apart = (a: number, b: number) => { const d = Math.abs(a - b) % TURN; return Math.min(d, TURN - d); };

/**
 * A place on their ring for everyone, clear of you, of the corners and of each other. `held` is where
 * people were before: they stay there, so logging one chat moves one face and not the whole sky.
 */
export function placeOrbit(list: readonly Orbiter[], w: number, h: number, held?: ReadonlyMap<string, Spot>): Map<string, Spot> {
  const ring = rings(w, h);
  const boxes: { x: number; y: number; w: number; h: number }[] = [
    { x: w / 2, y: h / 2, w: YOU + 2, h: YOU + 2 },
    // The key to the colours sits bottom left, the count of people who did not fit top right.
    { x: 26, y: h - 26, w: 52, h: 52 },
    { x: w - 34, y: 12, w: 68, h: 24 },
  ];
  const out = new Map<string, Spot>();
  const put = (o: Orbiter, at: number) => {
    const r = ring[o.zone];
    const x = w / 2 + Math.cos(at) * r.rx;
    const y = h / 2 + Math.sin(at) * r.ry;
    out.set(o.e.p.id, { id: o.e.p.id, zone: o.zone, at, x, y });
    boxes.push({ x, y: y + NAME_H / 2, w: Math.max(NAME_W, FACE[o.zone]), h: FACE[o.zone] + NAME_H });
  };
  const stay = (o: Orbiter) => held?.get(o.e.p.id)?.zone === o.zone;
  for (const o of list) if (stay(o)) put(o, held!.get(o.e.p.id)!.at);
  list.forEach((o, i) => {
    if (out.has(o.e.p.id)) return;
    const want = held?.get(o.e.p.id)?.at ?? -Math.PI / 2 + 0.5 + i * GOLDEN;
    const r = ring[o.zone];
    const bw = Math.max(NAME_W, FACE[o.zone]);
    const bh = FACE[o.zone] + NAME_H;
    let best = want;
    let score = -Infinity;
    for (let k = 0; k < STEPS; k++) {
      const at = (k / STEPS) * TURN;
      const x = w / 2 + Math.cos(at) * r.rx;
      const y = h / 2 + Math.sin(at) * r.ry + NAME_H / 2;
      let gap = Infinity;
      for (const b of boxes) gap = Math.min(gap, Math.max(Math.abs(x - b.x) - (bw + b.w) / 2, Math.abs(y - b.y) - (bh + b.h) / 2));
      // Clear of everything comes first. Among clear places, the one nearest to where they want to be.
      const s = Math.min(gap, 3) * 10 - apart(at, want);
      if (s > score) { score = s; best = at; }
    }
    put(o, best);
  });
  return out;
}
