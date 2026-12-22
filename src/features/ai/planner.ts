import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { atMin, dayKey, type Ms } from '@/lib/time';

import { insights } from './patterns';
import type { AiData } from './store';

/** When lokinAi checks in: after lunch and in the evening, while there is still time to fix the day. */
export const CHECKINS = [{ slot: 'midday', min: 14 * 60 + 10 }, { slot: 'evening', min: 19 * 60 + 40 }] as const;

const PLAIN = { en: 'How is today going? Two minutes with me and we fix the rest of it.', hi: 'Kaisa chal raha hai din? Do minute de, baaki din set kar dete hain.' };

/**
 * Two check-ins a day. Today's carry what stands out right now, and are written again on every
 * change in the app, so a habit that was ticked is not nagged about. Days further out have no
 * numbers yet and carry a plain line.
 */
export function planCheckins(snap: Snap, at: Ms, notes = insights): PingRequest[] {
  const ai = snap.ai as AiData | undefined;
  if (!ai?.consent || !ai.checkins) return [];
  const hi = ai.lang === 'Hinglish';
  const today = dayKey(at);
  // The streak line is praise, not something to act on.
  const found = notes(at, ai.hide).filter((i) => i.id !== 'streak');
  return CHECKINS.flatMap(({ slot, min }, i): PingRequest[] => {
    const base = { kind: 'coach' as const, ownerId: 'ai', title: 'lokinAi', to: 'Ai', params: { checkin: slot } };
    const note = found[i] ?? found[0];
    const when = atMin(today, min);
    return [
      ...(when > at ? [{ ...base, key: `coach:ai:${slot}-today`, when: { type: 'once' as const, at: when }, body: note ? (hi ? note.hi : note.en) : PLAIN[hi ? 'hi' : 'en'] }] : []),
      { ...base, key: `coach:ai:${slot}`, when: { type: 'daily' as const, min }, skip: [today], body: PLAIN[hi ? 'hi' : 'en'] },
    ];
  });
}

registerPlanner('ai', ['ai', 'habits', 'tasks', 'water', 'squad', 'glow'], (snap, at) => planCheckins(snap, at));
