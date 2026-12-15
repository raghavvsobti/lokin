/**
 * The words of every ping that has a tone. Pure: pass the real data in (stop names, streak, days since
 * a call, a person's first name), get a title and a body back. Every line is under 60 characters for
 * the title and 90 for the body, even with a long name.
 *
 * Savage rules, kept here so no planner can forget them: it only speaks on a day with nothing ticked
 * (`savageOk`), never about health, medicine, loss or family illness (`touchy`), never about a person or the
 * private log, and it falls back to Cheeky whenever a rule says no.
 */
import type { Tone } from './store';

export type { Tone };

export type Line = { title: string; body: string };

export const TITLE_MAX = 60;
export const BODY_MAX = 90;

/** Names that point at health, medicine or care. A habit with one of these never gets a Savage line. */
const TOUCHY = /\b(med\w*|pill\w*|vitamin\w*|tablet\w*|insulin|doctor|dr\.?|dentist|therap\w*|physio\w*|dialysis|inhaler|injection|health|sick|ill\w*|ill|cancer|hospital|clinic|surgery|grie\w*|funeral|passed|loss|late|rehab|asthma|diabet\w*|bp|blood)\b/i;

/** True when a name is about health, medicine, loss or care. */
export const touchy = (name: string): boolean => TOUCHY.test(name);

/**
 * The first option that fits. Nothing is ever cut: every list ends with a short line that holds no name, so a very
 * long name moves the copy to a shorter template. When none fits, the shortest one wins.
 */
export function fit(options: readonly string[], max: number): string {
  for (const o of options) if (o.length < max) return o;
  return [...options].sort((a, b) => a.length - b.length)[0] ?? '';
}

const line = (title: readonly string[], body: readonly string[]): Line => ({ title: fit(title, TITLE_MAX), body: fit(body, BODY_MAX) });

/** Savage becomes Cheeky unless the day allows it. `ok` is true only on a day with nothing ticked. */
export const savageOk = (tone: Tone, ok: boolean): Tone => (tone === 'Savage' && !ok ? 'Cheeky' : tone);

const days = (n: number): string => (n === 1 ? '1 day' : `${n} days`);

/** A heads-up before a stop. `today` is true for the ring that happens today with nothing ticked yet. */
export function habitLead(tone: Tone, d: { name: string; lead: number; range: string; savage?: boolean }): Line {
  const t = savageOk(tone, !!d.savage && !touchy(d.name));
  const { name, lead, range } = d;
  const gym = /\b(gym|workout|lift\w*|weights?)\b/i.test(name);
  if (t === 'Gentle') return line([`${name} starts in ${lead} minutes`, `${name} in ${lead} min`, `Starts in ${lead} min`], [`${range}. Your flame is waiting.`, `${range}.`]);
  if (t === 'Cheeky') return line([`${name} in ${lead} min. Chop chop.`, `${name} in ${lead} min`, `Starts in ${lead} min. Chop chop.`], [`${range}. Your flame is watching.`, `${range}.`]);
  return line(gym ? ['The dumbbells filed a missing person report', `${name} in ${lead} min. Or not.`] : [`${name} in ${lead} min. Or not.`, `${name} in ${lead} min`, `Starts in ${lead} min. Or not.`],
    [`${range}. Your flame has seen you skip before.`, `${range}. Last chance, champ.`]);
}

/** Evening, nothing ticked. `stop` is the first stop of today still open. */
export function eveningLine(tone: Tone, d: { stop: string | null; savage?: boolean }): Line {
  const t = savageOk(tone, !!d.savage && !(d.stop && touchy(d.stop)));
  const s = d.stop;
  if (t === 'Gentle') return line(['Nothing ticked yet today'], [s ? `${s} is still open. One small tick lights the day.` : 'One small tick lights the day.', 'One small tick lights the day.']);
  if (t === 'Cheeky') return line(['Your flame is shivering 🥶'], [s ? `One tick warms it up. ${s} is right there.` : 'One tick warms it up.', 'One tick warms it up.']);
  return line(['Zero ticks. The flame has noticed.'], [s ? `${s} has been waiting all day. Rude.` : 'The day is nearly gone. Bold.', 'The day is nearly gone. Bold.']);
}

/** A streak that ends today unless something is ticked. `n` is the run so far, `stop` an open stop. */
export function riskLine(tone: Tone, d: { n: number; stop: string | null; savage?: boolean }): Line {
  const t = savageOk(tone, !!d.savage && !(d.stop && touchy(d.stop)));
  const { n, stop } = d;
  if (t === 'Gentle') return line([`Your ${days(n)} streak needs one tick`, `${days(n)} streak, still open`], ['Tick one thing before midnight and it holds.']);
  if (t === 'Cheeky') return line([`${days(n)}. Do not make it awkward.`, `${days(n)} on the line`], ['Tick one thing before midnight.', 'Tick one thing.']);
  return line([`${days(n)}. Zero ticks today. Bold.`, `${days(n)} and nothing today`], [stop ? `${stop} would fix it in a minute.` : 'One tick would fix it. Just one.', 'One tick would fix it.']);
}

/**
 * A call that is due. `since` is days since the last call, null for a person never called.
 * Never about a person's health or loss: the caller passes only a first name. Savage is never used for a person.
 */
export function callDue(tone: Tone, d: { name: string; since: number | null; every: number; savage?: boolean }): Line {
  // A person is never a joke: Savage reads as Cheeky here, for family and for everyone else, on any day. That is the
  // safe choice: the squad knows a relation, not whether someone is ill or gone.
  const t = tone === 'Savage' ? 'Cheeky' : tone;
  const { name, since } = d;
  const gap = since === null ? 'No call logged yet.' : `${days(since)} since you spoke.`;
  if (t === 'Gentle') return line([`Call ${name}?`, 'A call is due'], [since === null ? 'No call logged yet. A short one is enough.' : `It has been ${days(since)}. A short call is enough.`, 'A short call is enough.']);
  return line([`${name} is due a call`, `Call ${name}?`, 'A call is due'], [`${gap} Two minutes?`, gap]);
}

/** A water ping. Water is health, so Savage never speaks here: it reads as Cheeky. */
export function water(tone: Tone, d: { soFar: string }): Line {
  if (tone === 'Gentle') return { title: 'Water', body: `${d.soFar} so far. A glass now?` };
  return line(['Your bottle misses you', 'Water o’clock'], [`${d.soFar} so far. One glass, then back to being busy.`, `${d.soFar} so far. One glass?`]);
}

/** The evening journal ping. `offerMemory` adds the memory option. Savage reads as Cheeky. */
export function journal(tone: Tone, d: { offerMemory: boolean }): Line {
  if (tone === 'Gentle') return { title: "Write today's page", body: d.offerMemory ? 'Two lines is enough. Or save one memory.' : 'Two lines is enough.' };
  return line(["Today's page is blank", 'A blank page'], [d.offerMemory ? 'Two lines is enough. Or save one memory. Go on.' : 'Two lines is enough. Go on.', 'Two lines is enough.']);
}

/** The golden hour starts. `endText` reads like `6 pm`. Savage reads as Cheeky. */
export function goldenHour(tone: Tone, d: { endText: string }): Line {
  if (tone === 'Gentle') return line(['Golden hour is on'], [`Everything pays double until ${d.endText}.`]);
  return line([`Golden hour. Everything pays double till ${d.endText}.`, 'Golden hour. Everything pays double.'], ['Tick something while it lasts.']);
}

/** One sample line for each tone, shown on the Pings screen. */
export const SAMPLE: Record<Tone, Line> = {
  Gentle: { title: 'Gym starts in 10 minutes', body: '7:45 to 8:15 pm. Your flame is waiting.' },
  Cheeky: { title: 'Your flame is shivering 🥶', body: 'One tick warms it up. Feed birds is right there.' },
  Savage: { title: 'The dumbbells filed a missing person report', body: 'Gym in 10 min. Last seen: Monday.' },
};
