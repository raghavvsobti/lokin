import { MULTIPLIERS, POINTS, type Kind } from './earn';

/** What each kind of Spark is called on the This week list. */
export const KIND_LABEL: Record<Kind, string> = {
  habits: 'Habits', flame: 'Flame days', water: 'Water', checkin: 'Check-in', journal: 'Journal', zen: 'Zen', gym: 'Gym',
  calls: 'Calls', memories: 'Memories', stories: 'Stories', ontime: 'On time', chain: 'Blue flame', people: 'People', visits: 'First visits', zendnd: 'Zen, quiet phone', word: 'Word of the day', quit: 'Clean days', golden: 'Golden hour', streak: 'Streak bonus', boost: 'Double Spark day',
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
  { title: 'Tick a habit on time', sub: 'Within 10 minutes of its start, on the same day.', trail: `+${POINTS.onTime}` },
  { title: 'Three on time in a row', sub: 'Lights the blue flame. Once a day.', trail: `+${POINTS.chain}` },
  { title: 'Log a call', sub: `Up to ${POINTS.callCap} a day.`, trail: String(POINTS.call) },
  { title: 'Save a memory or a story', sub: `Up to ${POINTS.cap} a day for each.`, trail: String(POINTS.memory) },
  { title: 'Add a person to your squad', sub: `Up to ${POINTS.peopleCap} a day.`, trail: `+${POINTS.person}` },
  { title: 'Fill in a birthday or phone', sub: `The first time. Up to ${POINTS.peopleCap} a day.`, trail: `+${POINTS.detail}` },
  { title: 'Tick a talking point after a call', sub: `Up to ${POINTS.peopleCap} a day.`, trail: `+${POINTS.talk}` },
  { title: 'Open a part of the app for the first time', sub: 'Once for each place.', trail: `+${POINTS.visit}` },
  { title: 'Zen with Do Not Disturb on', sub: 'A session of 5 minutes or more. Once a day.', trail: `+${POINTS.zenDnd}` },
  { title: 'Play the word of the day', sub: 'Once a day.', trail: `+${POINTS.word}` },
  { title: 'A clean day', sub: 'For each day that counts.', trail: `+${POINTS.quit}` },
  { title: 'Golden hour', sub: 'Ticks in the golden hour count twice.', trail: 'x2' },
  { title: 'Streak bonus', sub: `${[...MULTIPLIERS].reverse().map((m) => `${m.label} from ${m.from} days`).join(', ')}.`, trail: 'Bonus' },
  { title: 'Comeback', sub: 'Your first tick after a missed day counts double.', trail: 'x2' },
];
