/* eslint-disable no-restricted-imports -- the hourly nudges read what other features know about today. */
/**
 * The hourly nudges: what a mother would say, worked out on the phone with no model. Each hour
 * looks at what is still missing today (water, a habit past its time, the gym, a meal not logged,
 * work due today, things to buy) and says one thing about it. The kind of day comes first: a fast
 * is not asked about lunch, a sick day gets rest, a holiday gets no scolding. Something left alone
 * for hours on a normal day gets a telling off.
 */
import { dayOf, open as openQuestions, QUESTIONS, type DayLog } from '@/features/checkin/logic';
import { registry } from '@/lib/registry';
import type { StoreName } from '@/lib/store';
import { dayKey, type Ms } from '@/lib/time';

import { dayNow, planOf, type DayNow } from './dayNow';
import { habitSay, type HabitAsk, type Line } from './habitLines';
import { read } from './stat';
import { live, type BaseRecord } from '@/lib/record';
import type { Heat } from './store';

/** On the hour, from 9 in the morning to 10 at night. */
export const MOM_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22] as const;

export type MomDay = {
  water: { goal: number; drunk: number } | null;
  /** What kind of day it is. Missing means a normal one. */
  day?: DayNow;
  /** Habits planned today and not done, with their time of day in minutes. */
  habits: HabitAsk[];
  /** Open things on the shopping list. */
  buy?: string[];
  /** Today's workout, when one is planned and not done. */
  gym: string | null;
  /** Meals not logged, with the minute each starts to make sense. */
  meals: { meal: 'breakfast' | 'lunch' | 'dinner'; from: number }[];
  /** The rest of the daily check-in that is still unanswered: last night's drinks, medicines, grooming. */
  asks: { q: 'drinks' | 'meds' | 'groom'; from: number }[];
  dueToday: number;
};

export type Nudge = { id: string; area: StoreName; soft: Line; hard: Line; /** Hours it has been waiting. */ waited: number };

const MEAL_FROM = { breakfast: 10 * 60, lunch: 15 * 60, dinner: 21 * 60 } as const;
const MEAL_HI = { breakfast: 'Nashta', lunch: 'Lunch', dinner: 'Dinner' } as const;
const MEAL_EN = { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner' } as const;

const snapOf = <T,>(name: string): T | undefined => registry.get(name as StoreName)?.snapshot() as T | undefined;

/** Today as the nudges see it. */
export function momDay(at: Ms): MomDay {
  const today = dayKey(at);
  const goal = read('water.goalMl', undefined as never, at);
  const plan = read('gym.today', undefined as never, at) as { type: string } | null;
  const trained = ((read('gym.doneDays', { from: today, to: today } as never, at) ?? []) as string[]).includes(today);
  const checkin = snapOf<{ on?: boolean; end?: number; days?: DayLog[] }>('checkin');
  const meds = ((read('medicine.scheduled', undefined as never, at) as unknown[] | null) ?? []).length > 0;
  const openNow = checkin?.on ? openQuestions(dayOf(checkin.days ?? [], today), { end: 24 * 60 }, 24 * 60, meds) : [];
  return {
    water: goal ? { goal, drunk: read('water.todayMl', undefined as never, at) ?? 0 } : null,
    day: dayNow(today, at),
    habits: planOf(at).filter((h) => h.need !== 'Off' && !h.done).map((h) => ({ name: h.name, time: h.time, ...(h.about ? { about: h.about } : null), ...(h.need === 'Optional' ? { optional: true } : null) })),
    buy: live((snapOf<{ shop?: (BaseRecord & { name: string; done: boolean })[] }>('lists')?.shop) ?? []).filter((x) => !x.done).map((x) => x.name),
    gym: plan && plan.type !== 'Rest' && !trained ? plan.type : null,
    meals: (['breakfast', 'lunch', 'dinner'] as const).filter((m) => openNow.includes(m)).map((meal) => ({ meal, from: MEAL_FROM[meal] })),
    asks: (['drinks', 'meds', 'groom'] as const).filter((q) => openNow.includes(q)).map((q) => ({ q, from: Math.max(9 * 60, QUESTIONS.find((x) => x.id === q)!.from) })),
    dueToday: read('tasks.dueToday', undefined as never, at) ?? 0,
  };
}

/** Everything worth a word at this hour, the longest waiting first. Pure. */
export function nudgesAt(day: MomDay, hour: number, hide: readonly string[] = []): Nudge[] {
  const min = hour * 60;
  const out: Nudge[] = [];
  const kind = day.day?.kind ?? 'Normal';
  const sick = kind === 'Sick';
  const fast = kind === 'Fasting';
  if (sick && hour % 3 === 2) out.push({ id: 'rest', area: 'today', waited: 1, soft: { en: 'How do you feel now? Rest, water, medicine. Nothing else today.', hi: 'Ab tabiyat kaisi hai? Aaram, paani, dawai. Aaj aur kuch nahi.' }, hard: { en: 'How do you feel now? Rest, water, medicine. Nothing else today.', hi: 'Ab tabiyat kaisi hai? Aaram, paani, dawai. Aaj aur kuch nahi.' } });
  if (fast && hour >= 12 && hour <= 18) { const l = FAST_CHECK[day.day?.have ?? 'any']; out.push({ id: 'fast', area: 'calendar', waited: 1, soft: l, hard: l }); }
  if (day.water && day.day?.have !== 'No water') {
    const { goal, drunk } = day.water;
    const share = Math.min(1, Math.max(0, (min - 480) / 780));
    const want = Math.round(goal * share);
    if (hour >= 10 && drunk < want * 0.8) {
      const behind = (want - drunk) / goal;
      out.push({ id: 'water', area: 'water', waited: behind > 0.3 ? 3 : 1,
        soft: { en: `Drink some water. ${drunk} of ${goal} ml so far.`, hi: `Paani pee le. Abhi tak ${drunk} of ${goal} ml hua hai.` },
        hard: { en: `${drunk} ml all day? Drink a full glass right now. I am not asking.`, hi: `Poore din mein ${drunk} ml? Abhi ek glass paani pee. Main pooch nahi rahi.` } });
    }
  }
  const gymHabit = day.habits.find((h) => h.name.trim().toLowerCase() === 'gym');
  for (const h of day.habits) {
    if (h === gymHabit && day.gym) continue;
    const say = habitSay(h, min);
    if (!say) continue;
    if (sick && say.sense !== 'medicine') continue;
    // The check-in already asks about this meal, and a fast asks about none.
    if (say.sense === 'eat' && (fast || day.meals.some((m) => h.name.toLowerCase().includes(m.meal)))) continue;
    if (say.sense === 'medicine' && day.asks.some((x) => x.q === 'meds')) continue;
    if (say.sense === 'water' && (day.water || day.day?.have === 'No water')) continue;
    out.push({ id: `habit:${h.name}`, area: 'habits', waited: (min - h.time) / 60, soft: say.soft, hard: say.hard });
  }
  // No gym nudge when it is a sick, travel or fasting day, or the person made the gym optional today.
  if (day.gym && !sick && !fast && kind !== 'Travel' && !gymHabit?.optional) {
    out.push({ id: 'gym', area: 'gym', waited: hour >= 20 ? 3 : hour >= 17 ? 1 : 0,
      soft: hour < 17 ? { en: `${day.gym} day today. Go to the gym.`, hi: `Aaj ${day.gym} day hai. Gym chale jana.` } : { en: `Gym is not done yet. Pack the bag and go.`, hi: `Gym abhi tak nahi hua. Bag utha aur nikal.` },
      hard: { en: `The day is ending and the gym has not seen you. Go, even for 20 minutes.`, hi: `Din khatam ho raha hai aur gym nahi gaya. 20 minute hi sahi, ja.` } });
  }
  for (const m of day.meals) {
    if (m.from > min || (fast && m.meal !== 'dinner')) continue;
    if (fast) {
      const l = { en: 'Did you break the fast? Tell me what you had.', hi: 'Vrat khola? Bata kya khaya.' };
      out.push({ id: 'meal:dinner', area: 'checkin', waited: 1, soft: l, hard: l });
      continue;
    }
    out.push({ id: `meal:${m.meal}`, area: 'checkin', waited: (min - m.from) / 60,
      soft: { en: `Did you eat ${MEAL_EN[m.meal]}? Tell me what it was.`, hi: `${MEAL_HI[m.meal]} kiya? Bata kya khaya.` },
      hard: { en: `Still nothing logged for ${MEAL_EN[m.meal]}. Did you skip it? Eat, then tell me.`, hi: `${MEAL_HI[m.meal]} ka kuch nahi likha. Khaya bhi hai ya nahi? Pehle kha, phir bata.` } });
  }
  for (const a of day.asks) {
    if (a.from > min || (sick && a.q !== 'meds')) continue;
    const waited = (min - a.from) / 60;
    if (a.q === 'meds') out.push({ id: 'ask:meds', area: 'medicine', waited: waited + 1,
      soft: { en: 'Did you take your medicine? Tell me.', hi: 'Dawai li? Bata de.' },
      hard: { en: 'Medicine, still not ticked. Take it now, then tell me.', hi: 'Dawai abhi tak tick nahi hui. Abhi le, phir bata.' } });
    if (a.q === 'drinks') out.push({ id: 'ask:drinks', area: 'checkin', waited: Math.min(waited, 2),
      soft: { en: 'Any drinks last night? Tell me the truth.', hi: 'Kal raat pi thi kya? Sach bata.' },
      hard: { en: 'You still have not told me about last night. Any drinks?', hi: 'Kal raat ka abhi tak nahi bataya. Pi thi ya nahi?' } });
    if (a.q === 'groom') out.push({ id: 'ask:groom', area: 'checkin', waited: Math.min(waited, 1),
      soft: { en: 'Haircut or beard trim today? Look at yourself once.', hi: 'Baal ya daadhi set karayi aaj? Ek baar sheesha dekh le.' },
      hard: { en: 'Haircut or trim today, yes or no? Tell me.', hi: 'Baal ya daadhi, karaya ya nahi? Bata.' } });
  }
  if (day.buy?.length && hour >= 17 && hour <= 20 && !sick) {
    const some = day.buy.slice(0, 3).join(', ');
    const more = day.buy.length > 3 ? day.buy.length - 3 : 0;
    const en = more ? `${some} and ${more} more` : some;
    const hi = more ? `${some} aur ${more} ${more === 1 ? 'aur cheez' : 'aur cheezein'}` : some;
    const l = { en: `Out today? Still to buy: ${en}.`, hi: `Bahar ho to lete aana: ${hi}.` };
    out.push({ id: 'buy', area: 'lists', waited: 1, soft: l, hard: l });
  }
  if (day.dueToday > 0 && hour >= 12 && !sick) {
    const n = day.dueToday;
    out.push({ id: 'due', area: 'tasks', waited: hour >= 19 ? 3 : 1,
      soft: { en: n === 1 ? 'One task is due today. Finish it before the evening.' : `${n} tasks are due today. Start with the smallest.`, hi: n === 1 ? 'Aaj ka ek kaam baaki hai. Shaam se pehle nipta de.' : `Aaj ke ${n} kaam baaki hain. Sabse chhota pehle kar.` },
      hard: { en: n === 1 ? 'That task is still open and the day is almost over. Do it now.' : `${n} tasks still open and the day is almost over. Pick one. Now.`, hi: n === 1 ? 'Woh kaam abhi bhi pada hai aur din khatam hone wala hai. Abhi kar.' : `${n} kaam abhi bhi pade hain aur din khatam hone wala hai. Ek utha, abhi.` } });
  }
  return out.filter((n) => !hide.includes(n.area)).sort((a, b) => b.waited - a.waited);
}

/** Halfway through a fast: a question that fits what it allows. */
const FAST_CHECK: Record<'Fruit' | 'Water' | 'No water' | 'any', Line> = {
  Fruit: { en: 'How is the fast going? Had some fruit?', hi: 'Vrat kaisa chal raha hai? Kuch fruit liya?' },
  Water: { en: 'How is the fast going? Keep sipping water.', hi: 'Vrat kaisa chal raha hai? Paani peete rehna.' },
  'No water': { en: 'How is the fast going? If you feel dizzy, stop and drink.', hi: 'Vrat kaisa chal raha hai? Chakkar aaye to ruk jana aur paani pee lena.' },
  any: { en: 'How is the fast going?', hi: 'Vrat kaisa chal raha hai?' },
};

/** The first word of a day that is not a normal one. It names the day, so a wrong guess gets corrected. */
export function openerFor(d: DayNow, hide: readonly string[] = []): Line | null {
  if (d.kind === 'Normal' || hide.includes('today')) return null;
  const why = hide.includes('calendar') ? null : d.why;
  if (d.kind === 'Fasting') {
    const eat = { Fruit: { en: ' Fruit and water are fine.', hi: ' Fruit aur paani le sakte ho.' }, Water: { en: ' Water only.', hi: ' Sirf paani.' }, 'No water': { en: ' No food, no water. Take it slow.', hi: ' Na khana, na paani. Aaram se.' } };
    const have = d.have && !hide.includes('calendar') ? eat[d.have] : { en: '', hi: '' };
    return { en: `${why ? `${why} today. Are you fasting?` : 'Fasting today.'}${have.en}`, hi: `${why ? `Aaj ${why} hai. Vrat rakha hai?` : 'Aaj vrat hai.'}${have.hi}` };
  }
  if (d.kind === 'Holiday') return { en: `${why ? `${why} today.` : 'Day off today.'} Slow down. What do you want to do?`, hi: `${why ? `Aaj ${why} hai.` : 'Aaj chhutti hai.'} Aaram se. Kya plan hai?` };
  if (d.kind === 'Sick') return { en: 'How do you feel today? Only rest, water and medicine.', hi: 'Aaj tabiyat kaisi hai? Bas aaram, paani aur dawai.' };
  return { en: 'Travel day. Ticket, charger, water. Have everything?', hi: 'Aaj safar hai. Ticket, charger, paani. Sab rakh liya?' };
}

/** A coming day that is not a normal one, before anything about it is known: three soft lines in place of the usual ones. */
export function quietDay(d: DayNow, hide: readonly string[] = []): { hour: number; line: Line }[] {
  const first = openerFor(d, hide);
  if (!first) return [];
  const mid: Line = d.kind === 'Fasting' ? FAST_CHECK[d.have ?? 'any'] : d.kind === 'Sick' ? { en: 'Drink some water. Did you take your medicine?', hi: 'Paani pee le. Dawai li?' } : { en: 'Water. And enjoy the day.', hi: 'Paani pee le. Aur din enjoy kar.' };
  return [{ hour: 9, line: first }, { hour: 14, line: mid }, { hour: 22, line: BED }];
}

const BED: Line = { en: 'Phone down. Sleep now, tomorrow needs you.', hi: 'Phone rakh de. So ja ab, kal bhi din hai.' };
const PROUD: Line = { en: 'Everything is done so far. Proud of you.', hi: 'Sab ho gaya abhi tak. Shabaash.' };

/** What a day with no numbers yet gets said, one per hour. */
export const PLAIN_HOURS: Record<number, Line> = {
  9: { en: 'Good morning. Water first, then the phone.', hi: 'Uth gaya? Pehle paani pee, phone baad mein.' },
  10: { en: 'Did you eat breakfast?', hi: 'Nashta kiya?' },
  11: { en: 'Drink some water.', hi: 'Paani pee le.' },
  12: { en: 'What is the one thing today is for? Start it.', hi: 'Aaj ka sabse zaroori kaam kaunsa hai? Shuru kar.' },
  13: { en: 'Lunch time. Eat properly.', hi: 'Lunch ka time ho gaya. Dhang se kha.' },
  14: { en: 'Sit straight and drink water.', hi: 'Seedha baith aur paani pee.' },
  15: { en: 'Stand up and walk for five minutes.', hi: 'Uth ke paanch minute chal le.' },
  16: { en: 'Water. And check what is still open today.', hi: 'Paani. Aur dekh aaj ka kya baaki hai.' },
  17: { en: 'Gym or a walk today? Go before you talk yourself out of it.', hi: 'Aaj gym ya walk? Bahana banne se pehle nikal ja.' },
  18: { en: 'Call someone you love today.', hi: 'Aaj kisi apne ko phone kar le.' },
  19: { en: 'Finish what is open before dinner.', hi: 'Dinner se pehle jo baaki hai nipta de.' },
  20: { en: 'Eat dinner on time.', hi: 'Dinner time pe kar le.' },
  21: { en: 'Tick what you did today. Then wind down.', hi: 'Aaj jo kiya woh tick kar de. Phir aaram.' },
  22: BED,
};

/**
 * The one line for an hour of today, or null when there is nothing to say. Hours take turns over
 * what is missing so the same thing is not said twice in a row. Three hours of waiting, or the
 * roast setting, gets the hard line. Soft never scolds.
 */
export function momLine(day: MomDay, hour: number, o: { hi: boolean; heat: Heat; hide?: readonly string[] }): string | null {
  const pick = (l: Line) => (o.hi ? l.hi : l.en);
  if (hour >= 22) return pick(BED);
  const first = hour === 9 && day.day ? openerFor(day.day, o.hide) : null;
  if (first) return pick(first);
  const list = nudgesAt(day, hour, o.hide);
  if (!list.length) return hour === 13 || hour === 19 ? pick(PROUD) : null;
  const n = list[hour % list.length]!;
  // Only a normal day gets a telling off.
  const hard = (day.day?.kind ?? 'Normal') === 'Normal' && o.heat !== 'Soft' && (o.heat === 'Roast me' || n.waited >= 3);
  return pick(hard ? n.hard : n.soft);
}
