import { callee, isMoment, senseOf, type Sense } from '@/features/habits/sense';

export type Line = { en: string; hi: string };

/** After this many hours a moment (home, office, waking up) has passed. Asking again helps nobody. */
const MOMENT_HOURS = 2;

type Said = { soft: Line; hard?: Line };
const l = (en: string, hi: string): Line => ({ en, hi });

/** What to say about each kind of habit. `n` is its name, `who` the person a call is to. */
const SAY: Record<Sense, (n: string, who: string) => Said> = {
  arrive: (n) => ({ soft: l(`Home yet? Tick ${n} once you are in.`, `Ghar pahunch gaye? Aate hi ${n} tick kar dena.`) }),
  leave: (n) => ({ soft: l(`${n}: done? Tick it so I know.`, `${n} ho gaya? Tick kar de, mujhe pata chal jayega.`) }),
  wake: (n) => ({ soft: l(`Up already? Tick ${n}.`, `Uth gaye? ${n} tick kar do.`) }),
  sleep: () => ({ soft: l('Phone down. Bed time.', 'Phone rakh de. Sone ka time hai.') }),
  work: (n) => ({ soft: l(`Working today? Tick ${n}. Day off? Skip it, the streak holds.`, `Aaj ${n} hai? Tick kar de. Chhutti hai to skip kar de, streak nahi tootegi.`) }),
  pray: (n) => ({ soft: l(`${n} is still open. Five quiet minutes are enough.`, `${n} abhi baaki hai. Paanch minute shaanti se kar le.`), hard: l(`${n} has waited for hours. Sit down for five minutes now.`, `${n} subah se baaki hai. Ab paanch minute baith ja.`) }),
  meditate: (n) => ({ soft: l(`${n}: three minutes count. Sit and breathe.`, `${n}: teen minute bhi chalega. Baith aur saans le.`), hard: l(`${n} is still open. You had time for the phone. Three minutes, now.`, `${n} abhi bhi baaki hai. Phone ke liye time tha na? Teen minute, abhi.`) }),
  gym: (n) => ({ soft: l(`${n} is still open. Twenty minutes count.`, `${n} abhi baaki hai. Bees minute bhi chalega.`), hard: l(`The day is ending and ${n} has not seen you. Shoes on.`, `Din khatam ho raha hai aur ${n} nahi hua. Joote pehen aur nikal.`) }),
  move: (n) => ({ soft: l(`${n} is still open. Ten minutes count.`, `${n} abhi baaki hai. Das minute bhi chalega.`), hard: l(`${n} is still waiting. Shoes on, ten minutes.`, `${n} kab se baaki hai. Joote pehen, das minute.`) }),
  read: (n) => ({ soft: l(`${n} is still open. Two pages or ten minutes will do.`, `${n} abhi baaki hai. Do page ya das minute bhi chalega.`), hard: l(`${n} has been waiting for hours. Ten minutes. Start now.`, `${n} kab se baaki hai. Das minute. Abhi shuru kar.`) }),
  water: (n) => ({ soft: l(`${n}: drink a glass now and tick it.`, `${n}: ek glass abhi pee aur tick kar de.`) }),
  eat: (n) => ({ soft: l(`Had ${n.toLowerCase()} yet? Eat properly, then tick it.`, `${n} kiya? Dhang se kha, phir tick kar de.`) }),
  medicine: (n) => ({ soft: l(`${n}: taken? Tick it.`, `${n} li? Tick kar de.`), hard: l(`${n} is still not ticked. Check the strip, then tell me.`, `${n} abhi tak tick nahi hui. Strip dekh, phir bata.`) }),
  call: (n, who) => (who
    ? { soft: l(`Call ${who}. Two minutes is enough.`, `${who} ko phone kar le. Do minute bhi chalega.`), hard: l(`${who} has not heard from you today. Call now.`, `Aaj ${who} ko phone nahi kiya. Abhi laga.`) }
    : { soft: l(`${n} is still open. Two minutes is enough.`, `${n} abhi baaki hai. Do minute bhi chalega.`) }),
  feed: (n) => ({ soft: l(`${n}: done? Someone is hungry.`, `${n} ho gaya? Koi bhookha baitha hai.`) }),
  clean: (n) => ({ soft: l(`${n} is still open. Start with one corner.`, `${n} abhi baaki hai. Ek kone se shuru kar.`), hard: l(`${n} will not do itself. Ten minutes.`, `${n} khud nahi hoga. Das minute de.`) }),
  bath: (n) => ({ soft: l(`${n} is still open. Go, you will feel better.`, `${n} abhi baaki hai. Ja, accha lagega.`) }),
  other: (n) => ({ soft: l(`${n}: done? Tick it. Not today? Skip it.`, `${n} ho gaya? Tick kar de. Aaj nahi karna to skip kar de.`), hard: l(`${n} is still open. Do it now, or skip it for today.`, `${n} abhi bhi baaki hai. Ab kar le, ya aaj ke liye skip kar de.`) }),
};

export type HabitAsk = { name: string; time: number; about?: string; optional?: boolean };

/**
 * What to say about an open habit at a minute of the day, or null when there is nothing fair to say:
 * it is optional, or it was a moment that has passed.
 */
export function habitSay(h: HabitAsk, min: number): { soft: Line; hard: Line; sense: Sense } | null {
  if (h.optional || h.time > min) return null;
  const sense = senseOf(h.name, h.about);
  if (sense === 'sleep' || (isMoment(sense) && min - h.time > MOMENT_HOURS * 60)) return null;
  const s = SAY[sense](h.name.trim(), callee(h.name));
  return { sense, soft: s.soft, hard: s.hard ?? s.soft };
}
