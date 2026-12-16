import { levelOf, recoveryOf, SLEEP_NEED } from '../recovery';

const clock = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

describe('recovery from sleep', () => {
  it('REC-01 says nothing when last night is not logged', () => {
    expect(recoveryOf({ nights: [420, 420, 0], clock })).toBeNull();
  });
  it('REC-02 a full week of full nights is fully charged with no debt', () => {
    const r = recoveryOf({ nights: Array(7).fill(SLEEP_NEED), clock })!;
    expect(r).toMatchObject({ score: 100, level: 'Charged', debt: 0, tonight: SLEEP_NEED });
    expect(r.line).toBe('8h last night. No sleep debt this week.');
  });
  it('REC-03 short nights lower the score, count the debt and ask for a longer night, at most an hour more', () => {
    const r = recoveryOf({ nights: [390, 390, 360, 480, 410, 0, 380], clock })!;
    expect(r.nights).toBe(6);
    expect(r.debt).toBe(90 + 90 + 120 + 0 + 70 + 100);
    expect(r.score).toBeLessThan(85);
    expect(r.tonight).toBe(SLEEP_NEED + 60);
    expect(r.line).toBe('6h 20m last night. 7h 50m short over 6 nights.');
  });
  it('REC-04 the bedtime counts back from the wake-up time, with time to fall asleep', () => {
    const r = recoveryOf({ nights: Array(7).fill(SLEEP_NEED), wakeMin: 7 * 60 + 15, clock })!;
    expect(r.bedBy).toBe(23 * 60);
    expect(r.tips.at(-1)).toEqual({ kind: 'bed', text: 'In bed by 23:00 for 8h before your 7:15 wake-up.' });
    expect(recoveryOf({ nights: [480], clock })!.tips.at(-1)!.text).toBe('Aim for 8h tonight.');
  });
  it('REC-05 a rough morning lowers it, a great one lifts it, and the levels have fixed edges', () => {
    const base = { nights: [420, 420, 420], clock };
    const plain = recoveryOf(base)!.score;
    expect(recoveryOf({ ...base, feel: 'Rough' })!.score).toBe(plain - 8);
    expect(recoveryOf({ ...base, feel: 'Great' })!.score).toBe(plain + 5);
    expect([54, 55, 69, 70, 84, 85].map(levelOf)).toEqual(['Low', 'Fair', 'Fair', 'Good', 'Good', 'Charged']);
  });
  it('REC-06 a low night says go light and nap, never more than three tips, none with a dash', () => {
    const r = recoveryOf({ nights: [240, 600, 300, 620, 250, 500, 240], clock })!;
    expect(r.level).toBe('Low');
    expect(r.tips.map((t) => t.kind)).toEqual(['move', 'nap', 'bed']);
    for (const t of r.tips) expect(t.text).not.toMatch(/[—–]/);
  });
});
