import { newId } from '@/lib/id';
import { dayKey, parseClock, type Ms } from '@/lib/time';

type Raw = Record<string, unknown>;

/**
 * v2 to v3. Words saved with a `due` instant become calendar days, `known` strings become records,
 * and each day's drop keeps its words and starts with none handled. Nothing the user saved is dropped.
 */
export function migrateWordsV3(old: Raw, at: Ms): Raw {
  const bank = (Array.isArray(old.bank) ? old.bank : []) as Raw[];
  const known = (Array.isArray(old.known) ? old.known : []) as string[];
  const drops = (old.drops && typeof old.drops === 'object' ? old.drops : {}) as Record<string, string[]>;
  const base = (created: number, id?: unknown) => ({ id: typeof id === 'string' && id ? id : newId(), createdAt: created, updatedAt: created, deletedAt: null });
  return {
    bank: bank.map((b) => ({
      ...base(typeof b.saved === 'number' ? b.saved : at, b.id), word: String(b.word), interval: Number(b.interval ?? 0),
      dueDay: dayKey(typeof b.due === 'number' ? b.due : at), source: 'search',
    })),
    known: known.map((word) => ({ ...base(at), word })),
    drops: Object.entries(drops).map(([day, words]) => ({ ...base(at), day, words: words.map((word) => ({ word, handled: null })) })),
    reviews: [],
    prefs: {
      level: old.level === 'Easy' || old.level === 'Medium' || old.level === 'Advanced' ? old.level : 'Medium',
      perDay: Math.min(5, Math.max(1, Number(old.perDay ?? 3))),
      dropMin: parseClock(String(old.dropTime ?? '')) ?? 480,
      askedPing: false, quietNoted: false,
    },
  };
}
