import { fmtTime } from '@/features/today/dates';
import { formatDay, relDay } from '@/lib/format';
import { dayKey, minOf, type Day } from '@/lib/time';

import { firstName } from './logic';
import type { CallLog, Person, TextApp, TextLog } from './store';
import { talkLength } from './talk-match';

const APP: Record<string, string> = { phone: 'Phone', whatsapp: 'WhatsApp', botim: 'Botim', sms: 'SMS' };
export const appName = (a: string): string => APP[a] ?? a;

/** "WhatsApp video call, 14 min" or "Phone call, 3 min, you called". Null for calls logged by hand. */
export function callLine(c: Pick<CallLog, 'app' | 'durationSec' | 'video' | 'dir'>): string | null {
  if (!c.app) return null;
  const what = `${appName(c.app)}${c.video ? ' video' : ''} call`;
  const len = c.durationSec ? `, ${talkLength(c.durationSec)}` : '';
  const dir = c.dir === 'out' ? ', you called' : c.dir === 'in' ? `, they called` : '';
  return `${what}${len}${dir}`;
}

/** "She", "He", or the first name when no pronoun is set. */
export function subjectOf(p: Pick<Person, 'name' | 'pronoun'>): string {
  return p.pronoun === 'her' ? 'She' : p.pronoun === 'him' ? 'He' : firstName(p.name);
}

/** "She texted you last on Thursday, 17 December" and "9:14 pm on WhatsApp". "today" and "yesterday" read as words. */
export function lastTextLines(p: Pick<Person, 'name' | 'pronoun'>, t: Pick<TextLog, 'at' | 'app'>, today: Day): { title: string; sub: string } {
  const d = dayKey(t.at);
  const rel = relDay(d, today);
  const when = rel === 'Today' || rel === 'Yesterday' ? rel.toLowerCase() : `on ${formatDay(d, 'long')}`;
  return { title: `${subjectOf(p)} texted you last ${when}`, sub: `${fmtTime(minOf(t.at))} on ${appName(t.app)}` };
}

/** "3 messages on WhatsApp, 9:14 pm". */
export function textLine(t: Pick<TextLog, 'at' | 'app' | 'count'>): string {
  const n = t.count === 1 ? '1 message' : `${t.count} messages`;
  return `${n} on ${appName(t.app as TextApp)}, ${fmtTime(minOf(t.at))}`;
}
