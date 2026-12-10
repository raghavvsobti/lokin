import { dropSeedStep, persisted } from '@/lib/store';

export type Period = 'Week' | 'Month';
export type Line = { t: string; s: string };
export type Recap = { title: string; range: string; big: string; sub: string; stats: { n: string; t: string }[]; care: Line[]; focus: Line[] };

/**
 * The recap. Its numbers come from habits, sleep, water and calls, which other parts
 * of the app own; this store ships the artboard's recap as the first one.
 */
const SAMPLE: Record<Period, Recap> = {
  Week: {
    title: 'The recap', range: '30 Nov to 6 Dec', big: 'Best week this month. You ate.', sub: '24 day streak. Gym 5 times.',
    stats: [{ n: '91%', t: 'habits' }, { n: '7h 5m', t: 'sleep' }, { n: '2.1 L', t: 'water' }],
    care: [{ t: 'Sleep dipped Friday', s: '5h 40m. Screens after 11 pm' }, { t: 'Ate out 4 times', s: 'Up from 2 last week' }, { t: 'Asha is waiting', s: 'No call in 21 days' }],
    focus: [{ t: 'Lights out by 11 pm', s: 'Phone charges outside the room' }, { t: 'Call Asha by Wednesday', s: 'Takes 10 minutes' }, { t: 'Cook 2 dinners at home', s: 'Plan them tonight' }],
  },
  Month: {
    title: 'November wrap', range: '1 to 30 November', big: 'You showed up 26 of 30 days.', sub: 'Best streak yet. 2 books done.',
    stats: [{ n: '87%', t: 'habits' }, { n: '+40m', t: 'sleep vs Oct' }, { n: '6h less', t: 'screen time' }],
    care: [{ t: 'Office habit slipped', s: 'Missed 6 of 20 days' }, { t: 'Vitamin D missed 4 times', s: 'Make it a full alarm' }, { t: 'Car PUC ends soon', s: 'Expires 26 December' }],
    focus: [{ t: 'Gym streak to 30 days', s: '16 days to go' }, { t: 'Finish book 10', s: 'Page 112 of 280' }, { t: 'Call Nani every week', s: 'She noticed. In a good way' }],
  },
};

type RecapData = {
  recaps: Record<Period, Recap>;
  /** Ping text on the lock screen. */
  ping: { title: string; body: string };
  seen: boolean;
  /** Focus lines turned into tasks, by title. */
  planned: string[];
  scheduled: string[];
};
type RecapActions = {
  markSeen: () => void;
  plan: (title: string) => void;
  setScheduled: (ids: string[]) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    recap: RecapData;
  }
}

const BLANK: Recap = { title: '', range: '', big: '', sub: '', stats: [], care: [], focus: [] };

/** A fresh install: no recap yet. */
export const empty = (): RecapData => ({ recaps: { Week: BLANK, Month: BLANK }, ping: { title: '', body: '' }, seen: false, planned: [], scheduled: [] });

/** The artboard's week and month recap. */
export const seed = (): RecapData => ({
  recaps: SAMPLE,
  ping: { title: 'Your week just dropped', body: 'Best week this month. 24 day streak. See what to fix and what to focus on.' },
  seen: false,
  planned: [],
  scheduled: [],
});

export const useRecap = persisted('recap', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): RecapActions => ({
    markSeen: () => set({ seen: true }),
    plan: (title) => set((s) => ({ planned: s.planned.includes(title) ? s.planned : [...s.planned, title] })),
    setScheduled: (scheduled) => set({ scheduled }),
  }),
});

/** A ready prompt for any AI agent, built from the recap on screen. */
export function forAI(r: Recap, period: Period) {
  const lines = [
    `Here is my ${period === 'Week' ? 'weekly' : 'monthly'} recap from lokin (${r.range}).`,
    `${r.big} ${r.sub}`,
    `Key numbers: ${r.stats.map((x) => `${x.n} ${x.t}`).join(', ')}.`,
    'Take care:',
    ...r.care.map((x) => `- ${x.t}: ${x.s}`),
    'Focus next:',
    ...r.focus.map((x) => `- ${x.t}: ${x.s}`),
    'Give me a short pep talk and a simple plan for the next ' + (period === 'Week' ? 'week' : 'month') + '.',
  ];
  return lines.join('\n');
}
