import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { addDays, atMin, dayKey, inWindow, type Day, type Min, type Ms } from '@/lib/time';
import { dueWords, planDrops, wordInfo, type WordsData } from './store';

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

/** How many vocabulary reminders a day. Must match `WordTimes` in the nudges store (a feature may not import another's store). */
export type WordTimes = 1 | 3 | 4;

/** The clock times of each setting. The first is the "learn" slot, which replaces the drop time. */
export const WORD_SLOTS: Record<3 | 4, readonly Min[]> = { 3: [600, 870, 1140], 4: [540, 780, 1020, 1230] };

/** Slots after the first are planned for today and the next 2 days only. */
const REPEAT_DAYS = 3;
const MEAN_MAX = 90;

/** The meaning cut to about 90 characters at a word end. */
export function shortMean(mean: string): string {
  const m = mean.trim();
  if (m.length <= MEAN_MAX) return m;
  const cut = m.slice(0, MEAN_MAX + 1);
  const at = cut.lastIndexOf(' ');
  return (at > 0 ? cut.slice(0, at) : cut.slice(0, MEAN_MAX)).replace(/[\s,;:.-]+$/, '');
}

/** The ping for slot `n` (1 to 4) of a day, for the word `w` with meaning `mean`. */
function slotCopy(n: number, w: string, mean: string, due = false): { title: string; body: string; to: 'Words' | 'WordCheck' } {
  const m = shortMean(mean) || 'Open Words to see it.';
  if (n === 1) return { title: `Today's word: ${w}`, body: m, to: 'Words' };
  if (n === 2) return { title: `Remember ${w}?`, body: `It means: ${m}`, to: 'Words' };
  if (n === 3) return { title: `Use ${w} in a sentence today`, body: m, to: 'Words' };
  // WordCheck only reviews due bank words, so any other word opens Words.
  if (!due) return { title: `Quick check: what does ${w} mean?`, body: 'Tap to see the meaning.', to: 'Words' };
  return { title: `Quick check: what does ${w} mean?`, body: 'Tap to see if you got it.', to: 'WordCheck' };
}

/**
 * Vocabulary pings. One a day at the drop time, or 3 or 4 a day (`nudges.wordTimes`). The first
 * slot runs 7 days ahead while that day's words are open. The others run today and the next 2 days,
 * even after the words are handled, and are dropped (not moved) inside quiet hours.
 */
export function planWords(snap: Snap, at: Ms): PingRequest[] {
  const w = snap.words as WordsData | undefined;
  const st = snap.settings as { quietOn: boolean; quietFromMin: Min; quietToMin: Min } | undefined;
  // The app always supplies nudges (its default is 3 a day). A snapshot without it falls back to 1 a day.
  const times = (snap.nudges as { wordTimes?: WordTimes } | undefined)?.wordTimes ?? 1;
  if (!w) return [];
  const quiet: Quiet = { on: st?.quietOn ?? false, from: st?.quietFromMin ?? 1320, to: st?.quietToMin ?? 360 };
  const today = dayKey(at);
  const drops = planDrops(w, today, 7);
  const out: PingRequest[] = [];
  for (const [i, d] of drops.entries()) {
    if (!d.words.length) continue;
    const open = d.words.filter((x) => x.handled === null || x.handled === 'saved');
    const slots = times === 1 ? [w.prefs.dropMin] : WORD_SLOTS[times];
    const meanOf = (word: string) => wordInfo(word, w.bank)?.mean ?? '';
    const first0 = dropInstant(d.day, slots[0], quiet);
    if (open.length) {
      const when = first0.at;
      if (when > at) {
        const first = open[0].word;
        const copy = times === 1
          ? { title: "Today's word is waiting", body: dropBody(d.words.map((x) => x.word)), to: 'Words' as const }
          : slotCopy(1, first, meanOf(first));
        out.push({ key: `words:drop:${d.day}`, kind: 'words', ownerId: 'drop', when: { type: 'once', at: when }, ...copy });
      }
    }
    if (times === 1 || i >= REPEAT_DAYS) continue;
    for (let n = 2; n <= slots.length; n++) {
      const min = slots[n - 1];
      if (quiet.on && inWindow(min, quiet.from, quiet.to)) continue;
      const when = atMin(d.day, min);
      if (when <= at || (first0.moved && when <= first0.at)) continue;
      const word = d.words[(n - 2) % d.words.length].word;
      out.push({ key: `words:s${n}:${d.day}`, kind: 'words', ownerId: `s${n}`, when: { type: 'once', at: when }, ...slotCopy(n, word, meanOf(word), dueWords(w.bank, d.day).some((b) => b.word === word)) });
    }
  }
  return out;
}

registerPlanner('words', ['words', 'settings', 'nudges'], planWords);
