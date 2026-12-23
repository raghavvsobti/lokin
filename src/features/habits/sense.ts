import type { Mode } from './types';

/**
 * What a habit is, read from its name. "Back home" is a moment you arrive at, "Call Mom" is a person
 * waiting, "Read" is something you can do a little of. Flick picks its words by this.
 */
export type Sense = 'arrive' | 'leave' | 'wake' | 'sleep' | 'work' | 'pray' | 'meditate' | 'gym' | 'move' | 'read' | 'water' | 'eat' | 'medicine' | 'call' | 'feed' | 'clean' | 'bath' | 'other';

const RULES: readonly [Sense, RegExp][] = [
  ['call', /\b(call|phone|ring|facetime|video call)\b/i],
  ['medicine', /\b(medicines?|meds?|pills?|tablets?|vitamins?|dawai|dawa|supplements?)\b/i],
  ['feed', /\b(feed|birds?|dog|cat|pets?|plants?)\b/i],
  ['clean', /\b(clean\w*|laundry|dish(es)?|sweep|mop|tidy|declutter|safai|wash (the )?(car|clothes|dishes))\b/i],
  ['wake', /\b(wake( ?up)?|get up|uthna)\b/i],
  ['sleep', /\b(sleep|bed ?time|lights out|go to bed|sona)\b/i],
  ['gym', /\b(gym|workout|work out|lift\w*|weights?)\b/i],
  ['pray', /\b(pooja|puja|paath|aarti|arti|mandir|temple|pray\w*|namaz|salah|church|gurudwara|jaap|chant\w*)\b/i],
  ['meditate', /\b(meditat\w*|zen|dhyan\w*|mindful\w*|breath\w*)\b/i],
  ['move', /\b(walk\w*|run|running|jog\w*|yoga|stretch\w*|swim\w*|cycl\w*|cricket|football|badminton|exercise)\b/i],
  ['read', /\b(read\w*|stud(y|ying)|learn\w*|practi[cs]e|journal|write|writing|revise)\b/i],
  ['water', /\b(water|hydrate|paani|pani)\b/i],
  ['eat', /\b(breakfast|lunch|dinner|snacks?|eat|nashta|khana)\b/i],
  ['bath', /\b(bath|shower|skin ?care|brush|shave|nahana)\b/i],
  ['arrive', /\b((back|reach(ed)?|come|coming|return) ?(to )?home|home ?coming|ghar)\b/i],
  ['leave', /\b(leave|commute|drive|head out|car (inside|outside|out|in)|park(ing)? (the )?car)\b/i],
  ['work', /\b(office|work|job|shift|duty|school|college|class(es)?)\b/i],
];

/** The person's own words help when the name alone says nothing. Two things in one name read as neither. */
export function senseOf(name: string, about = ''): Sense {
  const hit = (s: string) => [...new Set(RULES.filter(([, re]) => re.test(s)).map(([k]) => k))];
  const parts = name.split(/\s*(?:&|\+|,|\/|\band\b)\s*/i).filter(Boolean);
  if (parts.length > 1 && new Set(parts.map((p) => hit(p)[0] ?? 'other')).size > 1) return 'other';
  return hit(name)[0] ?? hit(about)[0] ?? 'other';
}

/** A moment that comes once and passes. Nobody can do a bit of it later. */
export const isMoment = (s: Sense): boolean => s === 'arrive' || s === 'leave' || s === 'wake' || s === 'work';

/** Who a call is to: "Call Mom (Night)" is Mom. Empty when the name does not say. */
export const callee = (name: string): string => name.replace(/\([^)]*\)/g, ' ').replace(/\b(video call|call|phone|ring|facetime|up|to|the|my)\b/gi, ' ').replace(/\s+/g, ' ').trim();

/** What each kind of day asks of a habit until the person says otherwise. */
export function suggestPlan(name: string, about = ''): { off: Mode[]; easy: Mode[] } {
  switch (senseOf(name, about)) {
    case 'work': case 'leave': return { off: ['Sick', 'Travel', 'Holiday'], easy: [] };
    case 'arrive': return { off: ['Sick', 'Travel', 'Holiday'], easy: [] };
    case 'gym': return { off: ['Sick', 'Travel'], easy: ['Fasting', 'Holiday'] };
    case 'move': return { off: ['Sick'], easy: ['Fasting', 'Travel', 'Holiday'] };
    case 'eat': return { off: [], easy: ['Fasting', 'Sick', 'Travel'] };
    case 'clean': case 'feed': return { off: ['Sick', 'Travel'], easy: ['Holiday'] };
    case 'wake': return { off: ['Sick'], easy: ['Holiday', 'Travel'] };
    case 'medicine': case 'water': return { off: [], easy: [] };
    case 'call': case 'pray': case 'meditate': case 'bath': return { off: [], easy: ['Sick', 'Travel'] };
    default: return { off: ['Sick'], easy: ['Travel', 'Holiday'] };
  }
}
