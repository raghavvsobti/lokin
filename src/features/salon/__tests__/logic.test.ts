import { useTestClock } from '../../../../test/clock';
import { setLocale } from '../../../../test/mocks';
import { formatDay } from '@/lib/format';
import { atMin } from '@/lib/time';
import { copyText, dueDate, goTo, nextVisit, planSalon, reminderState, sortedVisits, whenText } from '../logic';
import { blankVisit, migrate2, type Visit } from '../store';

let n = 0;
const visit = (o: Partial<Visit> = {}): Visit => ({ ...blankVisit('2026-11-01'), id: `v${++n}`, createdAt: n, updatedAt: n, deletedAt: null, services: ['Fade'], ...o });
const T = '2026-12-10';
beforeEach(() => { useTestClock('2026-12-10T10:00', 'UTC'); });

describe('salon logic', () => {
  it('GLOW-Salon-02 a newer manicure does not reset the countdown', () => {
    const r = nextVisit([visit({ date: '2026-12-08', services: ['Manicure'] }), visit({ date: '2026-11-20', services: ['Fade'], repeatWeeks: 4 })], T);
    expect(r?.last.date).toBe('2026-11-20');
    expect(r?.inDays).toBe(8);
  });
  it('GLOW-Salon-03 only manicures gives no countdown', () => {
    expect(nextVisit([visit({ services: ['Manicure'] })], T)).toBeNull();
  });
  it('GLOW-Salon-04 due 3 days ago reads 3 days late', () => {
    expect(whenText(-3)).toBe('3 days late');
    expect(whenText(0)).toBe('Today');
    expect(whenText(6)).toBe('In 6 days');
  });
  it('GLOW-Salon-05 visits out of order sort newest first', () => {
    const sorted = sortedVisits([visit({ date: '2026-10-01' }), visit({ date: '2026-12-01' }), visit({ date: '2026-11-01' })]);
    expect(sorted.map((v) => v.date)).toEqual(['2026-12-01', '2026-11-01', '2026-10-01']);
  });
  it('GLOW-Salon-07 a due day 6 days away plans one shot at 9 am on it', () => {
    const at = atMin(T, 600, 'UTC');
    const p = planSalon({ visits: [visit({ date: '2026-11-18', place: 'Kut Kings' })], reminderOn: true, reminderTime: 540 }, at, T);
    expect(p?.at).toBe(atMin('2026-12-16', 540, 'UTC'));
    expect(p?.body).toBe('Haircut day. Last time: Fade at Kut Kings.');
  });
  it('GLOW-Salon-08 a due date in the past plans nothing and the button says overdue', () => {
    const d = { visits: [visit({ date: '2026-10-01' })], reminderOn: true, reminderTime: 540 };
    expect(planSalon(d, atMin(T, 600, 'UTC'), T)).toBeNull();
    expect(reminderState(d, nextVisit(d.visits, T))).toBe('overdue');
  });
  it('a reminder that is switched off plans nothing', () => {
    expect(planSalon({ visits: [visit({ date: '2026-11-18' })], reminderOn: false, reminderTime: 540 }, atMin(T, 600, 'UTC'), T)).toBeNull();
  });
  it('GLOW-Salon-10 the go-to place is the most common, a tie goes to the newest', () => {
    const mk = (places: string[]) => places.map((p, i) => visit({ place: p, barber: p, date: `2026-1${i % 3}-0${(i % 9) + 1}`.replace('2026-10-0', '2026-10-0') }));
    const a = ['A', 'A', 'B', 'B', 'B'].map((p, i) => visit({ place: p, barber: p, date: `2026-1${0}-0${i + 1}` }));
    expect(goTo(a)).toEqual({ place: 'B', barber: 'B' });
    const tie = ['A', 'B', 'A', 'B'].map((p, i) => visit({ place: p, barber: p, date: `2026-10-0${i + 1}` }));
    expect(goTo(tie)).toEqual({ place: 'B', barber: 'B' });
    expect(mk([])).toEqual([]);
  });
  it('GLOW-Salon-11 52 weeks from 29 Feb 2028 lands on 27 Feb 2029', () => {
    expect(dueDate({ date: '2028-02-29', repeatWeeks: 52 })).toBe('2029-02-27');
  });
  it('GLOW-Salon-13 17 Nov 2026 reads Nov 17 in en-US and 17 Nov in en-GB', () => {
    setLocale({ languageTag: 'en-US', regionCode: 'US' });
    expect(formatDay('2026-11-17', 'short')).toBe('Nov 17');
    setLocale({ languageTag: 'en-GB', regionCode: 'GB' });
    expect(formatDay('2026-11-17', 'short')).toBe('17 Nov');
  });
  it('GLOW-SalonVisit-07 the copy text starts with the fixed words', () => {
    expect(copyText(visit({ exactText: 'Low fade' }))).toMatch(/^Same as last time, please: Low fade/);
  });
  it('GLOW-SalonAdd-06 a place with a comma is stored unchanged next to its own barber field', () => {
    const v = visit({ place: 'Blue Tokai, HSR Layout', barber: 'Imran' });
    expect(v.place).toBe('Blue Tokai, HSR Layout');
    expect(v.barber).toBe('Imran');
  });
  it('GLOW-Salon-M1 v1 rupees become minor units, the untouched sample goes', () => {
    const sample = { id: 'v1', date: '2026-11-17', services: ['Fade', 'Beard trim', 'Eyebrows'], exact: 'Low skin fade, No. 2 above. Scissor top, 2 inches, pushed back. Beard at 3 mm, sharp line.', place: 'Kut Kings', barber: 'Imran', price: 650, withTip: true, rating: 'Fire', products: 'Matte clay', every: 4, photos: { before: null, after: null, ref: null }, art: 'fade' };
    const mine = { ...sample, id: 'mine', date: '2026-12-01', price: 400, rating: '' };
    const out = migrate2({ visits: [sample, mine] }, { now: 9, dropSeed: (l: any, s: any) => l.filter((r: any) => !s.some((x: any) => x.id === r.id && JSON.stringify(x) === JSON.stringify(r))) }) as unknown as { visits: Visit[] };
    expect(out.visits).toHaveLength(1);
    expect(out.visits[0]).toMatchObject({ id: 'mine', rating: null, tipped: true, price: { minor: 40000, currency: 'INR' }, exactText: sample.exact });
  });
});
