import '@/features';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { atMin } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { slotNow } from '../meals';
import { migrate2, useGlow } from '../store';

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T13:00:00', 'UTC');
});

describe('meals', () => {
  it('GLOW-Health-04 at 02:10 the card shows last night\'s Dinner', () => {
    expect(slotNow(atMin('2026-12-11', 130))).toMatchObject({ slot: 'Dinner', day: '2026-12-10' });
  });

  it('GLOW-Health-05 slot edges at 11, 16 and 19', () => {
    const at = (h: number, m: number) => slotNow(atMin('2026-12-10', h * 60 + m)).slot;
    expect([at(10, 59), at(11, 0), at(15, 59), at(16, 0), at(18, 59), at(19, 0)]).toEqual(['Breakfast', 'Lunch', 'Lunch', 'Snacks', 'Snacks', 'Dinner']);
  });

  it('glow.mealNow gives QuickAdd the slot and the saved meal', () => {
    expect(stat('glow.mealNow')).toEqual({ slot: 'Lunch', day: '2026-12-10', meal: null });
    useGlow.getState().setMeal('Lunch', { food: 'Dal' });
    expect(stat('glow.mealNow')).toEqual({ slot: 'Lunch', day: '2026-12-10', meal: { place: 'Eating in', food: 'Dal' } });
  });

  it('glow.eatOutCount is null with no meals in the range and counts eat outs otherwise', () => {
    const r = { from: '2026-12-04', to: '2026-12-10' };
    expect(stat('glow.eatOutCount', r)).toBeNull();
    useGlow.getState().setMeal('Lunch', { place: 'Eating in' });
    expect(stat('glow.eatOutCount', r)).toBe(0);
    useGlow.getState().setMeal('Lunch', { place: 'Eating out' });
    expect(stat('glow.eatOutCount', r)).toBe(1);
  });

  it('GLOW-X-11 a tombstoned illness is not the active one', () => {
    const ill = useGlow.getState().startIllness('Fever');
    expect(stat('sick.active')?.id).toBe(ill.id);
    useGlow.getState().removeIllness(ill.id);
    expect(stat('sick.active')).toBeNull();
  });
});

describe('glow v1 to v2', () => {
  const ctx = { now: Date.parse('2026-12-10T10:00:00Z'), dropSeed: <T,>(l: readonly T[]) => [...l] };
  it('keeps a user meal and illness with their ids, a blank card stays blank', () => {
    const out = migrate2({
      meals: [{ id: 'm1', day: '2026-12-01', slot: 'Lunch', place: 'Eating out', food: 'Biryani' }],
      sick: [{ id: 's1', what: 'Migraine', start: '2026-11-01', end: '2026-11-02', note: 'Dark room' }],
      card: { blood: '', allergies: '', conditions: '', first: '', second: '', doctor: '' },
    }, ctx) as { meals: { id: string; food: string }[]; illnesses: { id: string; symptom: string; note: string }[]; card: { updatedAt: number } };
    expect(out.meals).toEqual([expect.objectContaining({ id: 'm1', food: 'Biryani' })]);
    expect(out.illnesses).toEqual([expect.objectContaining({ id: 's1', symptom: 'Other', note: 'Migraine. Dark room' })]);
    expect(out.card.updatedAt).toBe(0);
  });

  it('a filled v1 card is parsed into lists and contacts', () => {
    const out = migrate2({ card: { blood: 'O+', allergies: 'Penicillin, peanuts', conditions: '', first: 'Mum, +91 98450 12345', second: '', doctor: 'Dr Rao' } }, ctx) as {
      card: { blood: string; allergies: string[]; contacts: { first: { name: string; phone: string }; doctor: { name: string; phone: string } } };
    };
    expect(out.card.blood).toBe('O+');
    expect(out.card.allergies).toEqual(['Penicillin', 'peanuts']);
    expect(out.card.contacts.first).toEqual({ name: 'Mum', phone: '+919845012345' });
    expect(out.card.contacts.doctor).toEqual({ name: 'Dr Rao', phone: '' });
  });
});

describe('emergency number and phones', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const e = require('../emergency') as typeof import('../emergency');
  it('GLOW-Emergency-01 the region table', () => {
    expect(['IN', 'US', 'CA', 'GB', 'AU', 'NZ', 'DE', 'ZZ'].map(e.emergencyNumber)).toEqual(['112', '911', '911', '999', '000', '111', '112', '112']);
    expect(e.emergencyNumber(null)).toBe('112');
  });
  it('GLOW-Emergency-04 an override must be 2 to 5 digits', () => {
    expect([e.validNumber('1'), e.validNumber('123456'), e.validNumber('10a'), e.validNumber('100')]).toEqual([false, false, false, true]);
    expect(e.dialNumber({ numberOverride: '1', region: 'US' })).toBe('911');
  });
  it('GLOW-Emergency-14 an extension is dropped from the dial string', () => {
    expect(e.dialString('+91 98450-12345 ext 22')).toBe('+919845012345');
  });
});
