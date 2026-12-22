import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { atMin, dayKey, type Ms } from '@/lib/time';

import { MOM_HOURS, PLAIN_HOURS, momDay, momLine, type MomDay } from './mom';
import { insights } from './patterns';
import type { AiData } from './store';

/** When lokinAi checks in: after lunch and in the evening, while there is still time to fix the day. */
export const CHECKINS = [{ slot: 'midday', min: 14 * 60 + 10 }, { slot: 'evening', min: 19 * 60 + 40 }] as const;

const PLAIN = { en: 'How is today going? Two minutes with me and we fix the rest of it.', hi: 'Kaisa chal raha hai din? Do minute de, baaki din set kar dete hain.' };

/** The ping carries its own words into the chat, so a tap shows them there as lokinAi's line. */
const said = <T extends PingRequest>(r: T): T => ({ ...r, params: { ...r.params, say: r.body } });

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
      ...(when > at ? [said({ ...base, key: `coach:ai:${slot}-today`, when: { type: 'once' as const, at: when }, body: note ? (hi ? note.hi : note.en) : PLAIN[hi ? 'hi' : 'en'] })] : []),
      said({ ...base, key: `coach:ai:${slot}`, when: { type: 'daily' as const, min }, skip: [today], body: PLAIN[hi ? 'hi' : 'en'] }),
    ];
  });
}

/**
 * One nudge an hour, like a mother would. Today's are written from what is still missing, and
 * written again on every change, so a glass of water drunk is not nagged about. An hour with
 * nothing missing stays quiet. Other days have no numbers yet and get a plain reminder.
 */
export function planMom(snap: Snap, at: Ms, dayOf: (at: Ms) => MomDay = momDay): PingRequest[] {
  const ai = snap.ai as AiData | undefined;
  if (!ai?.consent || !ai.hourly) return [];
  const hi = ai.lang !== 'English';
  const today = dayKey(at);
  const day = dayOf(at);
  return MOM_HOURS.flatMap((hour): PingRequest[] => {
    const base = { kind: 'coach' as const, ownerId: 'ai', title: 'lokinAi', to: 'Ai', params: { checkin: 'hour' } };
    const when = atMin(today, hour * 60);
    const body = when > at ? momLine(day, hour, { hi, heat: ai.heat, hide: ai.hide }) : null;
    return [
      ...(body ? [said({ ...base, key: `coach:ai:h${hour}-today`, when: { type: 'once' as const, at: when }, body })] : []),
      said({ ...base, key: `coach:ai:h${hour}`, when: { type: 'daily' as const, min: hour * 60 }, skip: [today], body: PLAIN_HOURS[hour]![hi ? 'hi' : 'en'] }),
    ];
  });
}

registerPlanner('ai', ['ai', 'habits', 'tasks', 'water', 'squad', 'glow', 'gym', 'checkin'], (snap, at) => [...planCheckins(snap, at), ...planMom(snap, at)]);
