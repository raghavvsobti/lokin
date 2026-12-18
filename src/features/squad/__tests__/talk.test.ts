import { useTestClock } from '../../../../test/clock';
import { empty, mergeAuto, textsOf, type AutoBatch, type SquadData } from '../store';
import { lastTextLines, callLine, textLine } from '../talk-labels';
import { buildRoster, match, norm, suggestKey, talkLength } from '../talk-match';

const people = [
  { id: 'a', name: 'Asha Kapoor', phone: '+971501234567' },
  { id: 'n', name: 'Nani', phone: '+919820012345' },
  { id: 'r1', name: 'Rahul Shah' },
  { id: 'r2', name: 'Rahul Verma' },
];
const roster = buildRoster(people, { '820012345': 'Maa ❤️' });
const H = 3600e3;

describe('matching calls and texts to Squad', () => {
  it('TALK-MATCH-01 a number matches whatever the format', () => {
    expect(match(roster, null, '050 123 4567')?.id).toBe('a');
    expect(match(roster, '+971 50 123 4567', null)?.id).toBe('a');
    expect(match(roster, null, '+44 20 7946 0000')).toBeNull();
  });
  it('TALK-MATCH-02 names match exactly, by the saved contact name, or by one unique first name', () => {
    expect(match(roster, 'asha kapoor')?.id).toBe('a');
    expect(match(roster, 'Maa ❤️')?.id).toBe('n');
    expect(match(roster, 'Asha')?.id).toBe('a');
    expect(match(roster, 'Nani Ji')?.id).toBe('n');
  });
  it('TALK-MATCH-03 two people with the same first name match neither, and strangers match no one', () => {
    expect(match(roster, 'Rahul')).toBeNull();
    expect(match(roster, 'Rohit')).toBeNull();
    expect(match(roster, '')).toBeNull();
  });
  it('TALK-MATCH-04 helpers', () => {
    expect(norm('  Asha  K.  ')).toBe('asha k');
    expect(suggestKey('Rohit', '+971 55 000 1111')).toBe('p:550001111');
    expect(suggestKey('Rohit S.', null)).toBe('n:rohit s');
    expect([45, 90, 840, 3600, 3900].map(talkLength)).toEqual(['45 sec', '2 min', '14 min', '1 h', '1 h 5 min']);
  });
});

describe('folding phone rows into Squad', () => {
  const base = (): SquadData => ({ ...empty(), people: [{ id: 'a', name: 'Asha', rel: 'Friend', everyDays: 14, createdAt: 0, updatedAt: 0, deletedAt: null } as never] });
  const batch = (over: Partial<AutoBatch> = {}): AutoBatch => ({ calls: [], texts: [], suggestions: [], ...over });

  it('TALK-MERGE-01 a call is logged once with app and length, even when read twice', () => {
    const at = useTestClock('2026-12-18T10:00:00Z');
    const b = batch({ calls: [{ key: 'phone:7', personId: 'a', at: at - H, app: 'phone', durationSec: 840.4, dir: 'out' }], callsSync: at - H });
    const s1 = { ...base(), ...mergeAuto(base(), b, at) };
    const s2 = { ...s1, ...mergeAuto(s1, b, at) };
    expect(s2.calls).toHaveLength(1);
    expect(s2.calls[0]).toMatchObject({ source: 'auto', app: 'phone', durationSec: 840, dir: 'out', key: 'phone:7' });
    expect(s2.track?.callsSync).toBe(at - H);
  });
  it('TALK-MERGE-02 a removed call never comes back, and people not in Squad are dropped', () => {
    const at = useTestClock('2026-12-18T10:00:00Z');
    const s = base();
    s.calls = [{ id: 'x', personId: 'a', at: 1, source: 'auto', key: 'wa:1', createdAt: 0, updatedAt: 0, deletedAt: 5 }];
    const out = mergeAuto(s, batch({ calls: [{ key: 'wa:1', personId: 'a', at: 1, app: 'whatsapp', durationSec: 60 }, { key: 'wa:2', personId: 'zz', at: 2, app: 'whatsapp', durationSec: 60 }] }), at);
    expect(out.calls).toHaveLength(1);
  });
  it('TALK-MERGE-03 texts within 30 minutes are one row with a count; later ones start a new row', () => {
    const at = useTestClock('2026-12-18T10:00:00Z');
    const t = (k: string, mins: number) => ({ key: k, personId: 'a', at: at - 3 * H + mins * 60e3, app: 'whatsapp' as const });
    const out = mergeAuto(base(), batch({ texts: [t('1', 0), t('2', 10), t('3', 25), t('4', 120)] }), at);
    const rows = textsOf(out as SquadData, 'a');
    expect(rows.map((r) => r.count)).toEqual([1, 3]);
  });
  it('TALK-MERGE-04 suggestions keep the newest per contact, skip "Not now", drop members and old ones', () => {
    const at = useTestClock('2026-12-18T10:00:00Z');
    const g = (key: string, ago: number) => ({ key, name: key, at: at - ago, durationSec: 120, app: 'phone' as const });
    const out = mergeAuto(base(), batch({ suggestions: [g('p:1', H), g('p:1', 2 * H), g('p:2', H), g('p:3', H), g('p:4', 20 * 24 * H)], skips: ['p:2'], drop: ['p:3'] }), at);
    expect(out.suggest?.map((x) => [x.key, x.at])).toEqual([['p:1', at - H]]);
    expect(out.suggestSkips).toEqual(['p:2']);
  });
});

describe('call and text lines', () => {
  it('TALK-LABEL-01 reads plainly', () => {
    useTestClock('2026-12-18T20:00:00', 'Asia/Dubai');
    expect(callLine({ app: 'whatsapp', durationSec: 840, video: true })).toBe('WhatsApp video call, 14 min');
    expect(callLine({ app: 'phone', durationSec: 45, dir: 'out' })).toBe('Phone call, 45 sec, you called');
    expect(callLine({})).toBeNull();
    const at = Date.parse('2026-12-18T17:14:00Z');
    expect(lastTextLines({ name: 'Asha', pronoun: 'her' }, { at, app: 'whatsapp' }, '2026-12-18')).toEqual({ title: 'She texted you last today', sub: '9:14 pm on WhatsApp' });
    expect(lastTextLines({ name: 'Kabir Shah' }, { at, app: 'sms' }, '2026-12-25').title).toMatch(/^Kabir texted you last on .*18/);
    expect(textLine({ at, app: 'botim', count: 3 })).toBe('3 messages on Botim, 9:14 pm');
  });
});
