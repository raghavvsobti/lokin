import { aftercare } from '../logic';

const rec = <T extends object>(x: T) => ({ id: 'x', createdAt: 1, updatedAt: 1, deletedAt: null, ...x });
const snap = (p: object) => ({ checkin: { days: [] }, glow: { body: [] }, water: { entries: [], goal: 2000, glass: 250 }, ...p }) as never;
const day = (drinks: string | null, meals = {}) => ({ day: '2026-12-14', meals, drinks, groom: null });

describe('morning-after card', () => {
  it('SPECIAL-Aftercare-01 an ordinary day shows nothing', () => {
    expect(aftercare(snap({ checkin: { days: [day('None')] } }), '2026-12-14', 9)).toBeNull();
    expect(aftercare(snap({}), '2026-12-14', 9)).toBeNull();
  });

  it('SPECIAL-Aftercare-02 a party adds half a litre to the water left and asks for breakfast', () => {
    const a = aftercare(snap({ checkin: { days: [day('Party')] }, water: { goal: 2000, glass: 250, entries: [rec({ day: '2026-12-14', ml: 500 })] } }), '2026-12-14', 9)!;
    expect(a).toMatchObject({ why: 'party', waterLeftMl: 2000, mealOpen: true, title: 'Big night. Easy does it.' });
  });

  it('SPECIAL-Aftercare-03 under 5 hours of sleep counts too, without the extra water; a logged meal stops the ask', () => {
    const a = aftercare(snap({ checkin: { days: [day(null, { breakfast: { what: '', food: 'Okay', skipped: false, at: 0 } })] }, glow: { body: [rec({ day: '2026-12-14', sleepMin: 250, steps: null })] } }), '2026-12-14', 9)!;
    expect(a).toMatchObject({ why: 'sleep', waterLeftMl: 2000, mealOpen: false });
  });
});
