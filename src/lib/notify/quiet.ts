import { addDays, atMin, dayKey, inWindow, minOf, type Ms } from '../time';
import { KINDS } from './kinds';
import type { Occurrence, PingRequest, QuietCfg } from './types';

/** True when a request rings through quiet hours. */
export const bypassesQuiet = (req: PingRequest): boolean => (req.quiet ?? KINDS[req.kind].quiet) === 'bypass';

/** The end of the quiet window that contains `at`. */
function windowEnd(at: Ms, q: QuietCfg, tz: string): Ms {
  const day = dayKey(at, tz);
  const spans = q.from > q.to;
  return atMin(spans && minOf(at, tz) >= q.from ? addDays(day, 1) : day, q.to, tz);
}

/**
 * Split occurrences into those that ring and those folded into one summary per
 * quiet window, due when the window ends (D13).
 */
export function applyQuiet(occ: readonly Occurrence[], quiet: QuietCfg, tz: string): { ring: Occurrence[]; summaries: { at: Ms; items: Occurrence[] }[] } {
  if (!quiet.on) return { ring: [...occ], summaries: [] };
  const ring: Occurrence[] = [];
  const groups = new Map<Ms, Occurrence[]>();
  for (const o of occ) {
    if (bypassesQuiet(o.req) || !inWindow(minOf(o.at, tz), quiet.from, quiet.to)) {
      ring.push(o);
      continue;
    }
    const end = windowEnd(o.at, quiet, tz);
    groups.set(end, [...(groups.get(end) ?? []), o]);
  }
  const summaries = [...groups].sort((a, b) => a[0] - b[0]).map(([at, items]) => ({ at, items }));
  return { ring, summaries };
}

/** Title and body of a quiet summary: "{n} things while you were away." and the first five titles. */
export function summaryContent(items: readonly Occurrence[]): { title: string; body: string } {
  const n = items.length;
  return { title: `${n} ${n === 1 ? 'thing' : 'things'} while you were away.`, body: items.slice(0, 5).map((o) => o.req.title).join(', ') };
}
