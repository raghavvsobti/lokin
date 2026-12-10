// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = (require as (m: string) => { readFileSync: (f: string, e: string) => string })('fs');

import * as gym from '@/features/gym/store';
import * as glow from '@/features/glow/store';
import * as medicine from '@/features/medicine/store';
import * as salon from '@/features/salon/store';
import * as sips from '@/features/sips/store';
import * as water from '@/features/water/store';

const NOW = Date.UTC(2026, 11, 10, 13, 0, 0);
const stores: [string, { seed: (at: number) => unknown; empty: () => unknown }][] = [
  ['water', water], ['gym', gym], ['sips', sips], ['salon', salon], ['medicine', medicine], ['glow', glow],
];

/** Every array of objects that look like records (carry an id), at any depth. */
function records(node: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) {
    for (const n of node) {
      if (n && typeof n === 'object' && 'id' in n) out.push(n as Record<string, unknown>);
      records(n, out);
    }
  } else if (node && typeof node === 'object') Object.values(node).forEach((v) => records(v, out));
  return out;
}
function keysDeep(node: unknown, out: [string, unknown][] = []): [string, unknown][] {
  if (Array.isArray(node)) node.forEach((n) => keysDeep(n, out));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) { out.push([k, v]); keysDeep(v, out); }
  return out;
}

describe('the six stores, first run and demo', () => {
  it('GLOW-X-09 the demo seed has no future cup, no stored notification id and no tombstone', () => {
    const s = sips.seed(NOW);
    expect(s.cups.length).toBeGreaterThan(0);
    expect(s.cups.filter((c) => c.at > NOW)).toEqual([]);
    let checked = 0;
    for (const [name, m] of stores) {
      const data = m.seed(NOW);
      for (const r of records(data)) {
        checked++;
        expect([name, r.deletedAt]).toEqual([name, null]);
      }
      for (const [k, v] of keysDeep(data)) {
        if (/notif|alarmId|pingId|reminderId/i.test(k)) expect([name, k, v == null || v === '' ? null : v]).toEqual([name, k, null]);
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('GLOW-X-10 every seed() and empty() returns valid records with the four Rec fields', () => {
    for (const [name, m] of stores) {
      const e = m.empty();
      expect([name, typeof e]).toEqual([name, 'object']);
      for (const data of [m.seed(NOW), e]) {
        const recs = records(data);
        for (const r of recs) {
          expect(typeof r.id).toBe('string');
          expect((r.id as string).length).toBeGreaterThan(0);
          expect([name, typeof r.createdAt]).toEqual([name, 'number']);
          expect([name, typeof r.updatedAt]).toEqual([name, 'number']);
          expect([name, 'deletedAt' in r]).toEqual([name, true]);
        }
      }
      const ids = records(m.seed(NOW)).map((r) => r.id);
      expect([name, new Set(ids).size]).toEqual([name, ids.length]);
      expect([name, records(e).length === 0 || name === 'glow']).toEqual([name, true]);
    }
    // The glow card is a single record even when empty, so it must carry the four fields too.
    const card = glow.empty().card as unknown as Record<string, unknown>;
    for (const k of ['id', 'createdAt', 'updatedAt', 'deletedAt']) expect(card).toHaveProperty(k);
  });
});

describe('honest copy', () => {
  const SCREENS = ['glow', 'Water', 'GymPlan', 'GymDay', 'Exercise', 'ExercisePick', 'GymPlanEdit', 'Sips', 'SipAdd', 'Salon', 'SalonVisit', 'SalonAdd', 'Medicine', 'MedAdd', 'Sick', 'Body', 'Emergency'];
  /** A typed count shown as a whole text: `>3 days<`, `"2 low"`, `` `1 open` ``. Counts built from data sit in `${}` and never match. */
  const FAKE = /(?:>\s*|(['"`]))\d+ (?:days?|on|low|open)\s*(?:<|\1)/;

  it('GLOW-X-06 no screen types a count like "3 days", "2 on", "4 low" or "1 open" as text', () => {
    expect(FAKE.test('<T>3 days</T>')).toBe(true);
    expect(FAKE.test("title: '2 low'")).toBe(true);
    expect(FAKE.test('<T>{`${n} days`}</T>')).toBe(false);
    const hits: string[] = [];
    for (const f of SCREENS) {
      fs.readFileSync(`src/app/${f}.tsx`, 'utf8').split('\n').forEach((line, i) => { if (FAKE.test(line)) hits.push(`${f}.tsx:${i + 1}: ${line.trim()}`); });
    }
    expect(hits).toEqual([]);
  });
});
