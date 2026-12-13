import { addDays, atMin, dayKey, now, type Day, type Min, type Ms } from '@/lib/time';

import { LINES } from './lines';

export type BoostCfg = { on: boolean; perDay: number; start: Min; end: Min };
export const PER_DAY = [1, 2, 3, 4] as const;

/** FNV-1a: the same day always draws the same times and lines, so re-planning never reshuffles. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

export type Boost = { at: Ms; day: Day; slot: number; line: number };

/**
 * `perDay` random times in the window. The window is cut into equal parts and each ping lands
 * somewhere in its own part, so two never bunch up. Lines differ within a day.
 */
export function boostsOn(cfg: BoostCfg, day: Day): Boost[] {
  if (!cfg.on || cfg.end <= cfg.start) return [];
  const n = Math.max(1, Math.min(PER_DAY[PER_DAY.length - 1], cfg.perDay));
  const part = (cfg.end - cfg.start) / n;
  const used = new Set<number>();
  const out: Boost[] = [];
  for (let i = 0; i < n; i++) {
    const r = hash(`${day}:${i}`);
    const min = Math.round(cfg.start + part * i + (r % 1000) / 1000 * part * 0.8 + part * 0.1);
    let line = hash(`line:${day}:${i}`) % LINES.length;
    while (used.has(line)) line = (line + 1) % LINES.length;
    used.add(line);
    out.push({ at: atMin(day, Math.min(cfg.end, min)), day, slot: i, line });
  }
  return out;
}

/** Pings for the rest of today and tomorrow. */
export function planBoosts(cfg: BoostCfg, at: Ms): Boost[] {
  const today = dayKey(at);
  return [today, addDays(today, 1)].flatMap((d) => boostsOn(cfg, d)).filter((b) => b.at > at);
}

/** A line for the screen: any line but the one showing. */
export function another(current: number, seed: number = now()): number {
  if (LINES.length < 2) return 0;
  const next = hash(`pick:${seed}`) % (LINES.length - 1);
  return next >= current ? next + 1 : next;
}

export { LINES };
