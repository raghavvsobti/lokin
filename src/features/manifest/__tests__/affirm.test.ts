import { atMin, dayKey } from '@/lib/time';

import { AFFIRMATIONS, ANGEL_MINS, affirmationFor, angelTitle } from '../affirmations';
import { planAffirm } from '../affirmPlanner';

const noQuiet = { on: false, from: 1320, to: 360 };
const at = atMin('2026-12-16', 6 * 60);

describe('angel numbers and affirmations', () => {
  it('AFF-01 over a hundred short lines, all different, no dashes', () => {
    expect(AFFIRMATIONS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(AFFIRMATIONS).size).toBe(AFFIRMATIONS.length);
    for (const a of AFFIRMATIONS) { expect(a.length).toBeLessThanOrEqual(60); expect(a).not.toMatch(/[—–]/); }
    for (const a of ['I am blessed.', 'I am lucky.', 'I attract money.']) expect(AFFIRMATIONS).toContain(a);
  });

  it('AFF-02 angel times are 1:11, 4:44 and 11:11, morning and night, with their titles', () => {
    expect(ANGEL_MINS).toEqual([71, 284, 671, 791, 1004, 1391]);
    expect(angelTitle(671)).toBe('11:11. Make a wish.');
    expect(angelTitle(1391)).toBe('11:11. Make a wish.');
    expect(angelTitle(71)).toBe('1:11. New beginnings.');
    expect(angelTitle(1004)).toBe('4:44. You are protected.');
  });

  it('AFF-03 plans 3 days of angel pings plus 3 affirmations a day, exact on the angel minute, opening Manifest', () => {
    const p = planAffirm({ angel: true, affirmPerDay: 3 }, noQuiet, at);
    // Today after 6:00: 11:11, 13:11, 16:44, 23:11 and the three extras. Then 9 a day for two more days.
    expect(p).toHaveLength(7 + 9 + 9);
    const eleven = p.find((r) => r.key === 'manifest:angel671:2026-12-16')!;
    expect(eleven).toMatchObject({ kind: 'manifest', title: '11:11. Make a wish.', to: 'Manifest', exact: true, when: { type: 'once', at: atMin('2026-12-16', 671) } });
    expect(AFFIRMATIONS).toContain(eleven.body);
    expect(p.every((r) => (r.when as { at: number }).at > at)).toBe(true);
    expect(new Set(p.map((r) => r.key)).size).toBe(p.length);
  });

  it('AFF-04 quiet hours drop the night angel pings and nothing else', () => {
    const p = planAffirm({ angel: true, affirmPerDay: 0 }, { on: true, from: 1320, to: 360 }, at);
    const mins = new Set(p.map((r) => r.ownerId));
    expect(mins).toEqual(new Set(['angel671', 'angel791', 'angel1004']));
  });

  it('AFF-05 both off plans nothing; a day never repeats a line', () => {
    expect(planAffirm({ angel: false, affirmPerDay: 0 }, noQuiet, at)).toEqual([]);
    const day = Array.from({ length: 12 }, (_, k) => affirmationFor(20438, k, 12));
    expect(new Set(day).size).toBe(12);
    expect(dayKey(at)).toBe('2026-12-16');
  });
});
