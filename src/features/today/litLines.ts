/** Lines for the flame-lit moment. All written for Betterish. One a day, picked by the day and the run. */
const LINES = [
  'You kept a promise to yourself today. Those count the most.',
  'Nobody clapped. You did it anyway. That is the whole secret.',
  'Small days like this one are what big years are made of.',
  'The person you want to be showed up today.',
  'You did not wait to feel ready. You started. Be proud of that.',
  'Rest easy tonight. Today is already a win.',
  'One more day where you chose yourself.',
  'Quiet work. Real progress. Nobody takes this day back.',
  'You are building someone you will thank later.',
  'Tired and done beats rested and wishing.',
  'This is how it changes. One lit day, then the next.',
  'Future you is smiling at this one.',
  'It was not luck. You showed up. Breathe that in.',
  'Hard days lit count double in the heart.',
  'Keep this feeling. It is yours, you earned it.',
  'The flame is small. So was every fire that ever mattered.',
  'Somebody out there needs the person you are becoming.',
  'Today you were stronger than your excuses.',
  'Slow is fine. Stopped is the only thing to avoid.',
  'You are proof to yourself now. Remember this on a bad day.',
] as const;

const MILESTONES: Record<number, string> = {
  1: 'Day one. Every long road starts with a first lit day.',
  3: 'Three days. This is where a habit starts to feel like you.',
  7: 'A full week. You are no longer trying. You are doing.',
  14: 'Two weeks. Most people quit before this. You did not.',
  21: 'Twenty one days. This is who you are now.',
  30: 'A whole month. Look how far the quiet days carried you.',
  50: 'Fifty days. Stop and feel this one. It is rare.',
  100: 'One hundred days. You built this with your own two hands.',
  365: 'A full year. There are no words big enough. Thank you for staying.',
};

/** The line for a lit day: a milestone line on a milestone run, else one picked by the day. Pure. */
export function litLine(day: string, run: number): string {
  const special = MILESTONES[run];
  if (special) return special;
  let h = 0;
  for (let i = 0; i < day.length; i++) h = (h * 31 + day.charCodeAt(i)) >>> 0;
  return LINES[h % LINES.length]!;
}

/** The small title over the big number. */
export const litTitle = (run: number): string => (run <= 1 ? 'Flame lit' : run in MILESTONES ? 'Milestone' : 'Flame lit');

export const LIT_LINES = LINES;
export const LIT_MILESTONES = MILESTONES;

/** Runs of one habit that earn the full screen. */
export const isMilestone = (run: number): boolean => run > 1 && run in MILESTONES;
