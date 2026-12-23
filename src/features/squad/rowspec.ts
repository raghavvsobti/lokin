import { plural } from '@/lib/format';
import { dueLabel, firstName, lastSpokeLabel } from './logic';
import type { PersonRowSpec } from './parts';
import type { Entry, Section } from './roster';
import type { Person } from './store';

const everyText = (n: number) => (n === 1 ? 'Every day' : `Every ${plural(n, 'day')}`);

export type RowActions = { onHold: (p: Person) => void; onSpoke: (p: Person) => void };

/** The row spec for one entry. Ghost rows say when the call is due; search hits say when you last spoke. */
export function rowSpec(e: Entry, kind: Section['kind'], a: RowActions): PersonRowSpec {
  const { p } = e;
  const base = { p, frac: e.frac, chip: e.chip, onLongPress: () => a.onHold(p) };
  const log = { icon: 'check' as const, label: `Log a chat with ${firstName(p.name)}`, onPress: () => a.onSpoke(p) };
  if (kind === 'ghost' && e.due != null && p.everyDays) {
    const sub = everyText(p.everyDays);
    // Says what is due, not just when: "Call today", not "Today".
    const trail = e.due < 0 ? dueLabel(e.due) : `Call ${dueLabel(e.due).toLowerCase()}`;
    return { ...base, sub, trail, label: `${p.name}, ${sub.toLowerCase()}, ${trail.toLowerCase()}`, action: log };
  }
  if (kind === 'hit') {
    const spoke = lastSpokeLabel(e.since);
    return { ...base, sub: `${p.rel}  ·  ${spoke}`, label: `${p.name}, ${p.rel}, ${spoke.toLowerCase()}`, action: log };
  }
  return { ...base, sub: p.rel, label: `${p.name}, ${p.rel}` };
}
