import { newId } from '@/lib/id';
import { dayKey, type Ms } from '@/lib/time';

type Raw = Record<string, unknown>;

/**
 * v2 to v3. Cards had a deck name, a `due` instant and a cache photo path. Now decks are records,
 * due is a calendar day, and every record has the base fields. Nothing the user made is dropped.
 */
export function migrateCardsV3(old: Raw, at: Ms): Raw {
  const rows = (Array.isArray(old.cards) ? old.cards : []) as Raw[];
  const decks = new Map<string, { id: string; name: string }>();
  const cards = rows.map((r) => {
    const name = String(r.deck ?? 'Cards').trim() || 'Cards';
    const key = name.toLowerCase();
    if (!decks.has(key)) decks.set(key, { id: newId(), name });
    const created = typeof r.created === 'number' ? r.created : at;
    return {
      id: String(r.id ?? newId()), createdAt: created, updatedAt: created, deletedAt: null,
      deckId: decks.get(key)!.id, front: String(r.front ?? ''), back: String(r.back ?? ''),
      legacyPicture: typeof r.picture === 'string' ? r.picture : undefined,
      readAloud: false, interval: Number(r.interval ?? 0),
      dueDay: dayKey(typeof r.due === 'number' ? r.due : at), lastReviewedDay: null, lapses: 0,
    };
  });
  return {
    decks: [...decks.values()].map((d) => ({ ...d, createdAt: at, updatedAt: at, deletedAt: null })),
    cards, reviews: [], lastDeckId: null, filterDeckId: null,
  };
}
