import { pixelsFor, tally } from '../logic';

const rec = <T extends object>(x: T) => ({ id: Math.abs(JSON.stringify(x).length).toString(), createdAt: 1, updatedAt: 1, deletedAt: null, ...x });
const snap = (p: object) => ({ journal: { entries: [] }, habits: { ticks: [] }, checkin: { days: [] }, glow: { body: [] }, water: { entries: [], goal: 2000 }, ...p }) as never;

describe('year in pixels', () => {
  it('SPECIAL-Pixels-01 mood colours each written day; other years and future days are left out', () => {
    const s = snap({ journal: { entries: [rec({ day: '2026-03-01', mood: 'Good' }), rec({ day: '2026-03-02', mood: 'Low' }), rec({ day: '2025-03-02', mood: 'Good' }), rec({ day: '2026-12-30', mood: 'Good' })] } });
    expect(pixelsFor(s, 'Mood', 2026, '2026-12-14')).toEqual({ '2026-03-01': 3, '2026-03-02': 1 });
  });

  it('SPECIAL-Pixels-02 habits: 3 ticks is green, 1 is yellow, and a day with none after you started is red', () => {
    const t = (day: string) => ({ day, habitId: 'h' });
    const s = snap({ habits: { ticks: [t('2026-12-10'), t('2026-12-10'), t('2026-12-10'), t('2026-12-12')] } });
    expect(pixelsFor(s, 'Habits', 2026, '2026-12-13')).toEqual({ '2026-12-10': 3, '2026-12-11': 1, '2026-12-12': 2, '2026-12-13': 1 });
  });

  it('SPECIAL-Pixels-03 food averages the day; drinks colour the night before; sleep and water use their goals', () => {
    const m = (food: string | null, skipped = false) => ({ what: '', food, skipped, at: 0 });
    const s = snap({
      checkin: { days: [{ day: '2026-12-10', meals: { breakfast: m('Healthy'), lunch: m('Healthy'), dinner: m('Junk') }, drinks: 'Party', groom: null }, { day: '2026-12-11', meals: { lunch: m('Junk'), dinner: m(null, true) }, drinks: 'None', groom: null }] },
      glow: { body: [rec({ day: '2026-12-10', sleepMin: 450, steps: null }), rec({ day: '2026-12-11', sleepMin: 240, steps: null })] },
      water: { goal: 2000, entries: [rec({ day: '2026-12-10', ml: 1200 }), rec({ day: '2026-12-10', ml: 900 }), rec({ day: '2026-12-11', ml: 500 })] },
    });
    expect(pixelsFor(s, 'Food', 2026, '2026-12-14')).toEqual({ '2026-12-10': 2, '2026-12-11': 1 });
    expect(pixelsFor(s, 'Drinks', 2026, '2026-12-14')).toEqual({ '2026-12-09': 1, '2026-12-10': 3 });
    expect(pixelsFor(s, 'Sleep', 2026, '2026-12-14')).toEqual({ '2026-12-10': 3, '2026-12-11': 1 });
    expect(pixelsFor(s, 'Water', 2026, '2026-12-14')).toEqual({ '2026-12-10': 3, '2026-12-11': 1 });
  });

  it('SPECIAL-Pixels-04 the tally counts each level and the longest run of green days', () => {
    expect(tally({ '2026-01-01': 3, '2026-01-02': 3, '2026-01-03': 1, '2026-01-05': 3, '2026-01-06': 2 })).toEqual({ logged: 5, counts: [3, 1, 1], bestRun: 2 });
  });
});
