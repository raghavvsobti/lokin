import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { addDays, atMin, dayKey, inWindow, type Day, type Min, type Ms } from '@/lib/time';
import { planDrops, type WordsData } from './store';

type Quiet = { on: boolean; from: Min; to: Min };

/** "Laconic, Ebullient and Equanimity". More than three: "A, B, C and 2 more". */
export function dropBody(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  if (words.length <= 3) return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
  return `${words.slice(0, 3).join(', ')} and ${words.length - 3} more`;
}

/**
 * When the drop pings. A drop time inside quiet hours moves to the quiet end: the same day when
 * the end is later today, tomorrow when the window started before midnight.
 */
export function dropInstant(day: Day, dropMin: Min, quiet: Quiet): { at: Ms; moved: boolean } {
  if (quiet.on && inWindow(dropMin, quiet.from, quiet.to)) {
    const nextDay = quiet.from > quiet.to && dropMin >= quiet.from;
    return { at: atMin(nextDay ? addDays(day, 1) : day, quiet.to), moved: true };
  }
  return { at: atMin(day, dropMin), moved: false };
}

/** One ping per day for the next 7 days, each naming that day's words. */
export function planWords(snap: Snap, at: Ms): PingRequest[] {
  const w = snap.words as WordsData | undefined;
  const st = snap.settings as { quietOn: boolean; quietFromMin: Min; quietToMin: Min } | undefined;
  if (!w) return [];
  const quiet: Quiet = { on: st?.quietOn ?? false, from: st?.quietFromMin ?? 1320, to: st?.quietToMin ?? 360 };
  const today = dayKey(at);
  const drops = planDrops(w, today, 7);
  const out: PingRequest[] = [];
  for (const d of drops) {
    const open = d.words.filter((x) => x.handled === null || x.handled === 'saved');
    if (!open.length) continue;
    const when = dropInstant(d.day, w.prefs.dropMin, quiet).at;
    if (when <= at) continue;
    out.push({
      key: `words:drop:${d.day}`, kind: 'words', ownerId: 'drop', when: { type: 'once', at: when },
      title: "Today's word is waiting", body: dropBody(d.words.map((x) => x.word)), to: 'Words',
    });
  }
  return out;
}

registerPlanner('words', ['words', 'settings'], planWords);
