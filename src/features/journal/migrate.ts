import { newId } from '@/lib/id';
import { type Ms } from '@/lib/time';

type Raw = Record<string, unknown>;

const PROMPTS = [
  'What made you smile today?',
  'What are you grateful for today?',
  'What did you learn today?',
  'Who made your day better?',
  'What would you do again tomorrow?',
  'What was hard today, and how did you handle it?',
  'What are you proud of today?',
];

/**
 * v2 to v3. Pages were an object keyed by day with a prompt text and a mood that defaulted to Good.
 * Now they are records. A page whose text was blank keeps its mood. The cache photo path is kept as is.
 */
export function migrateJournalV3(old: Raw, at: Ms): Raw {
  const entries = (old.entries && typeof old.entries === 'object' ? old.entries : {}) as Record<string, Raw>;
  return {
    entries: Object.entries(entries).map(([day, e]) => ({
      id: newId(), createdAt: at, updatedAt: at, deletedAt: null,
      day: String(e.date ?? day), text: String(e.text ?? ''),
      mood: e.mood === 'Good' || e.mood === 'Okay' || e.mood === 'Low' ? e.mood : null,
      promptId: Math.max(0, PROMPTS.indexOf(String(e.prompt ?? ''))),
      legacyPhoto: typeof e.photo === 'string' ? e.photo : undefined,
    })),
  };
}
