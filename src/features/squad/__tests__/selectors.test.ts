import { stat } from '@/lib/stats';
import { atMin } from '@/lib/time';
import { useSquad, empty, seed } from '../store';
import '../selectors';
import { daysUntil, dueLabel, heroPeople, wishInstant, normalizePhone } from '../logic';
import { planSquad } from '../planners';
import { create } from '@/lib/record';
import type { Person } from '../store';

const NOW = Date.UTC(2026, 11, 10, 12, 0, 0);
const person = (o: Partial<Person>) => create<Person>({ name: 'X', rel: 'Friend', everyDays: null, ...o } as never, NOW);

describe('squad logic', () => {
  it('SQUAD-People-03 daysUntil counts today as 0 and clamps 29 Feb', () => {
    expect(daysUntil({ d: 10, m: 11 }, '2026-12-10')).toBe(0);
    expect(daysUntil({ d: 11, m: 11 }, '2026-12-10')).toBe(1);
    expect(daysUntil({ d: 29, m: 1 }, '2026-12-10')).toBe(80);
    expect(daysUntil({ d: 29, m: 1, feb29: 'mar1' }, '2027-02-28')).toBe(1);
  });

  it('SQUAD-People-05 dueLabel words', () => {
    expect(dueLabel(-7)).toBe('7 days late');
    expect(dueLabel(-1)).toBe('1 day late');
    expect(dueLabel(0)).toBe('Today');
    expect(dueLabel(1)).toBe('Tomorrow');
    expect(dueLabel(5)).toBe('In 5 days');
  });

  it('SQUAD-People-07 hero lists everyone on the nearest day, sorted by name, only within 7 days', () => {
    const a = person({ name: 'Zed', birthday: { d: 12, m: 11 } });
    const b = person({ name: 'Amy', birthday: { d: 12, m: 11 } });
    const far = person({ name: 'Far', birthday: { d: 1, m: 5 } });
    expect(heroPeople([a, b, far], '2026-12-10')?.people.map((p) => p.name)).toEqual(['Amy', 'Zed']);
    expect(heroPeople([far], '2026-12-10')).toBeNull();
  });

  it('SQUAD-Midnight-01 the wish is due at 00:00 in their zone', () => {
    const p = person({ birthday: { d: 11, m: 11 }, tz: 'Asia/Dubai' });
    expect(wishInstant(p, 2026)).toBe(Date.UTC(2026, 11, 10, 20, 0, 0));
    expect(wishInstant(p, 2026)).toBe(atMin('2026-12-11', 0, 'Asia/Dubai'));
  });

  it('SQUAD-PersonAdd-10 phone numbers become E.164', () => {
    expect(normalizePhone('98765 43210')).toBe('+919876543210');
    expect(normalizePhone('+44 20 7946 0958')).toBe('+442079460958');
    expect(normalizePhone('abc')).toBe('');
  });
});

describe('squad store and stats', () => {
  beforeEach(() => useSquad.setState(seed(NOW)));

  it('SQUAD-People-04 overdue calls come from call logs', () => {
    const rows = stat('squad.overdueCalls', undefined, NOW) ?? [];
    const ids = rows.map((r) => r.personId);
    expect(ids).toContain('seed:squad:asha');
    expect(rows.find((r) => r.personId === 'seed:squad:asha')?.daysLate).toBe(7);
    expect(ids).not.toContain('seed:squad:nani');
  });

  it('SQUAD-People-08 tonight birthdays names the people whose day starts at midnight', () => {
    expect(stat('squad.tonightBirthdays', undefined, NOW)).toEqual(['Rohan']);
  });

  it('SQUAD-Person-04 deleting a person hides their calls and restore brings them back', () => {
    const s = useSquad.getState();
    s.deletePerson('seed:squad:asha');
    expect(stat('squad.overdueCalls', undefined, NOW)?.map((r) => r.personId)).not.toContain('seed:squad:asha');
    s.restorePerson('seed:squad:asha');
    expect(stat('squad.callLogs', 'seed:squad:asha', NOW)?.length).toBe(1);
  });

  it('SQUAD-People-11 sharing numbers are zero in Phase 1', () => {
    expect(stat('squad.sharingWithMe')).toBe(0);
    expect(stat('squad.iAmSharing')).toBe(0);
  });

  it('SQUAD-Midnight-02 plans eve, midnight and 8 am wish pings, and skips 8 am once wished', () => {
    const reqs = planSquad(useSquad.getState(), NOW).filter((r) => r.ownerId === 'seed:squad:rohan');
    expect(reqs.map((r) => r.key).sort()).toEqual(['wish:seed:squad:rohan:am', 'wish:seed:squad:rohan:eve', 'wish:seed:squad:rohan:mid']);
    expect(reqs.every((r) => r.kind === 'wish' && r.publicTitle && r.quiet === 'bypass')).toBe(true);
    useSquad.getState().markWished('seed:squad:rohan', 2026);
    const am = planSquad(useSquad.getState(), NOW).find((r) => r.key.endsWith(':am') && r.ownerId === 'seed:squad:rohan');
    expect(am?.skip?.length).toBe(1);
  });

  it('SQUAD-Store-01 empty store has no people and ghost mode', () => {
    useSquad.setState(empty());
    expect(useSquad.getState().people).toEqual([]);
    expect(useSquad.getState().ghost).toBe(true);
  });
});
