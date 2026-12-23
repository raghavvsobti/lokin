// "One thing": shake the phone (or tap the row) and Betterish picks one small
// thing to do right now from what is open today.
import { candidates, pickOne, type DayFacts } from '../oneThing';

const facts = (over: Partial<DayFacts> = {}): DayFacts => ({
  nowMin: 10 * 60, habits: [], waterMl: null, goalMl: null, dosesLeft: 0, overdueCalls: [], openTasks: 0, ...over,
});

describe('one thing', () => {
  it('TODAY-One-01 a clear day has nothing to pick', () => {
    expect(candidates(facts())).toEqual([]);
    expect(pickOne(candidates(facts()), 0)).toBeNull();
  });

  it('TODAY-One-02 medicine comes first, then a habit whose time has passed', () => {
    const list = candidates(facts({ dosesLeft: 2, habits: [{ id: 'h1', name: 'Gym', time: 7 * 60 }, { id: 'h2', name: 'Read', time: 21 * 60 }] }));
    expect(list.map((c) => c.title)).toEqual(['Take your medicine', 'Gym', 'Read']);
    expect(list[1]).toMatchObject({ kind: 'habit', id: 'h1', action: 'Done' });
  });

  it('TODAY-One-03 water shows only when you are behind for the hour', () => {
    expect(candidates(facts({ nowMin: 15 * 60, waterMl: 500, goalMl: 2500 })).map((c) => c.title)).toEqual(['Drink some water']);
    expect(candidates(facts({ nowMin: 15 * 60, waterMl: 2000, goalMl: 2500 }))).toEqual([]);
  });

  it('TODAY-One-04 an overdue call names the person, and open tasks come last', () => {
    const list = candidates(facts({ overdueCalls: ['Asha'], openTasks: 3 }));
    expect(list.map((c) => c.title)).toEqual(['Call Asha', 'Clear one task']);
    expect(list[0].to).toBe('Squad');
  });

  it('TODAY-One-05 the first pick is the most urgent and Another walks the list in order', () => {
    const list = candidates(facts({ dosesLeft: 1, openTasks: 1 }));
    expect(pickOne(list, 0)?.title).toBe('Take your medicine');
    expect(pickOne(list, 1)?.title).toBe('Clear one task');
    expect(pickOne(list, 2)?.title).toBe('Take your medicine');
  });
});
