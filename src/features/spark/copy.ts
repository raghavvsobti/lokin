import { MULTIPLIERS, POINTS, type Kind } from './earn';

/** What each kind of Spark is called on the This week list. */
export const KIND_LABEL: Record<Kind, string> = {
  habits: 'Habits', flame: 'Flame days', water: 'Water', checkin: 'Check-in', journal: 'Journal', zen: 'Zen', gym: 'Gym',
  calls: 'Calls', memories: 'Memories', stories: 'Stories', streak: 'Streak bonus', boost: 'Double Spark day',
};

/** The How to earn list. Every number comes from `POINTS`, so the words cannot drift from the rules. */
export const HOW: readonly { title: string; sub?: string; trail: string }[] = [
  { title: 'Tick a habit', trail: String(POINTS.tick) },
  { title: 'Finish every step of a stop', trail: `+${POINTS.steps}` },
  { title: 'Light the flame for the day', trail: `+${POINTS.flame}` },
  { title: 'Reach your water goal', trail: String(POINTS.water) },
  { title: 'Answer the whole check-in', trail: String(POINTS.checkin) },
  { title: 'Write a journal page', trail: String(POINTS.journal) },
  { title: 'Finish a Zen session', sub: 'Or listen for a minute.', trail: String(POINTS.zen) },
  { title: 'Finish a gym day', trail: String(POINTS.gym) },
  { title: 'Log a call', sub: `Up to ${POINTS.callCap} a day.`, trail: String(POINTS.call) },
  { title: 'Save a memory or a story', sub: `Up to ${POINTS.cap} a day for each.`, trail: String(POINTS.memory) },
  { title: 'Streak bonus', sub: `${[...MULTIPLIERS].reverse().map((m) => `${m.label} from ${m.from} days`).join(', ')}.`, trail: 'Bonus' },
  { title: 'Comeback', sub: 'Your first tick after a missed day counts double.', trail: 'x2' },
];
