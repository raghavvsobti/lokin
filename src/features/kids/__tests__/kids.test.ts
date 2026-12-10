import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { useAccount } from '@/features/account/store';
import { squadMapPeople } from '@/features/squad/actions';
import { useSquad } from '@/features/squad/store';
import { useTestClock } from '../../../../test/clock';
import { checkBirthYear } from '../logic';
import { adoptAccountKids, kidsFromAccount, v1SeedKid, type AccountKid } from '../migrate';
import { birthdaysIn } from '../selectors';
import { seed, switcherNames, useKids } from '../store';
import '../selectors';

const AT = Date.UTC(2026, 11, 10, 12, 0, 0);

beforeEach(() => {
  useTestClock('2026-12-10T12:00:00Z');
  registry.resetAll();
});

describe('kids store', () => {
  it('SQUAD-Kids-02 adds a kid with the name trimmed and both switches on', () => {
    const id = useKids.getState().addKid({ name: '  Mira ' });
    const kid = useKids.getState().kids.find((k) => k.id === id)!;
    expect(kid).toMatchObject({ name: 'Mira', flashCards: true, routine: true, deletedAt: null });
  });

  it('SQUAD-Kids-06 delete is a tombstone and restore brings it back', () => {
    const id = useKids.getState().addKid({ name: 'Mira' });
    useKids.getState().deleteKid(id);
    expect(useKids.getState().kids[0]!.deletedAt).not.toBeNull();
    expect(stat('kids.count')).toBeNull();
    useKids.getState().restoreKid(id);
    expect(stat('kids.count')).toBe(1);
  });

  it('SQUAD-Kids-08 two kids with the same name read Name (2) in the switcher only', () => {
    useKids.getState().addKid({ name: 'Mira' });
    useKids.getState().addKid({ name: 'mira' });
    expect(switcherNames(useKids.getState().kids)).toEqual(['Mira', 'mira (2)']);
    expect(useKids.getState().kids.map((k) => k.name)).toEqual(['Mira', 'mira']);
  });

  it('SQUAD-Kids-10 a birth year that has not happened is rejected', () => {
    expect(checkBirthYear('2099', 2026)).toEqual({ ok: false, error: 'Pick a year that has happened.' });
    expect(checkBirthYear('2019', 2026)).toEqual({ ok: true, year: 2019 });
    expect(checkBirthYear('', 2026)).toEqual({ ok: true, year: undefined });
    expect(checkBirthYear('19', 2026).ok).toBe(false);
  });

  it('seeds the artboard kid with a seed id', () => {
    expect(seed(AT).kids.map((k) => [k.id, k.name])).toEqual([['seed:kids:mira', 'Mira']]);
  });
});

describe('kids stats', () => {
  it('kids.count is null with no kids and counts live kids', () => {
    expect(stat('kids.count')).toBeNull();
    useKids.getState().addKid({ name: 'A' });
    useKids.getState().addKid({ name: 'B' });
    expect(stat('kids.count')).toBe(2);
  });

  it('kids.flags returns what the parent switched', () => {
    const id = useKids.getState().addKid({ name: 'A' });
    useKids.getState().updateKid(id, { routine: false });
    expect(stat('kids.flags', id)).toEqual({ flashCards: true, routine: false });
    expect(stat('kids.flags', 'nope')).toBeNull();
  });

  it('SQUAD-Kids-03 kids.decks counts the live cards of a kid deck', () => {
    const id = useKids.getState().addKid({ name: 'A' });
    const cards = jest.requireActual('@/features/cards/store') as typeof import('@/features/cards/store');
    const deck = cards.useCards.getState().addDeck('Space')!;
    cards.useCards.setState((s) => ({ decks: s.decks.map((d) => (d.id === deck.id ? { ...d, kidId: id } : d)) }));
    for (const f of ['a', 'b', 'c']) cards.useCards.getState().addCard({ deckId: deck.id, front: f, back: f });
    expect(stat('kids.decks', id)).toEqual([{ id: deck.id, name: 'Space', cards: 3 }]);
    expect(stat('kids.decks', 'other')).toBeNull();
  });

  it('SQUAD-Kids-07 the map never lists a kid', () => {
    useKids.getState().addKid({ name: 'Mira' });
    useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend', linkId: 'link-1' });
    useSquad.getState().addPerson({ name: 'Nani', rel: 'Family' });
    const names = squadMapPeople().map((p) => p.name);
    expect(names).toEqual(['Asha']);
    expect(names).not.toContain('Mira');
  });

  it('Q-D20 kid birthdays show by day, with the age they turn', () => {
    const k = useKids.getState();
    k.addKid({ name: 'Mira', birthYear: 2019, birthday: { d: 12, m: 11 } });
    k.addKid({ name: 'Zed', birthday: { d: 12, m: 11 } });
    k.addKid({ name: 'Far', birthday: { d: 1, m: 5 } });
    const rows = birthdaysIn(useKids.getState().kids, { from: '2026-12-01', to: '2026-12-31' });
    expect(rows.map((r) => [r.name, r.day, r.turns])).toEqual([['Mira', '2026-12-12', 7], ['Zed', '2026-12-12', null]]);
    expect(stat('kids.nextBirthday')).toMatchObject({ name: 'Mira', inDays: 2 });
    expect(stat('kids.birthdaysIn', { from: '2026-12-12', to: '2026-12-12' })).toHaveLength(2);
  });

  it('a 29 February kid is on 28 February in a common year', () => {
    useKids.getState().addKid({ name: 'Leap', birthday: { d: 29, m: 1 } });
    expect(birthdaysIn(useKids.getState().kids, { from: '2027-02-01', to: '2027-03-31' }).map((r) => r.day)).toEqual(['2027-02-28']);
  });
});

describe('kids move out of the account store (Q-D19, D39)', () => {
  const mine: AccountKid = { id: 'k1', name: 'Ria', flashCards: false, routine: true, decks: [{ id: 'd', name: 'Art', cards: 2, stars: 1 }] };

  it('PLATFORM-Store-02 the untouched sample kid is dropped', () => {
    expect(kidsFromAccount([v1SeedKid()], [], AT)).toEqual([]);
  });

  it('a sample kid the user changed is kept, with the changed switch', () => {
    const changed = { ...v1SeedKid(), flashCards: false };
    const out = kidsFromAccount([changed], [], AT);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: 'mira', name: 'Mira', flashCards: false, routine: true });
  });

  it('keeps the user kid, id and switches, and gives it the record fields', () => {
    const [k] = kidsFromAccount([mine], [], AT);
    expect(k).toMatchObject({ id: 'k1', name: 'Ria', flashCards: false, routine: true, routineSteps: [], createdAt: AT, deletedAt: null });
  });

  it('skips a kid that already moved and a row with no name', () => {
    expect(kidsFromAccount([mine, { id: 'x', name: '  ' }], [{ id: 'k1' }], AT)).toEqual([]);
  });

  it('adoptAccountKids moves once and clears the account copy', () => {
    useAccount.setState({ kids: [mine, v1SeedKid()] });
    const moved = adoptAccountKids(() => useAccount.getState().kids, () => useAccount.setState({ kids: [] }), AT);
    expect(moved).toBe(1);
    expect(useKids.getState().kids.map((k) => k.name)).toEqual(['Ria']);
    expect(useAccount.getState().kids).toEqual([]);
    expect(adoptAccountKids(() => useAccount.getState().kids, () => useAccount.setState({ kids: [] }), AT)).toBe(0);
    expect(useKids.getState().kids).toHaveLength(1);
  });

  it('squad: adoptKids moves nothing while the stores have not loaded, so the account copy is never lost', async () => {
    useAccount.setState({ kids: [mine] });
    const spy = jest.spyOn(registry, 'whenHydrated').mockResolvedValue('timeout');
    const { adoptKids } = require('@/features/account/kids') as typeof import('@/features/account/kids');
    expect(await adoptKids()).toBe(0);
    expect(useAccount.getState().kids).toEqual([mine]);
    spy.mockResolvedValue('ok');
    expect(await adoptKids()).toBe(1);
    expect(useAccount.getState().kids).toEqual([]);
    spy.mockRestore();
  });

  it('the account v2 migration still drops the untouched sample kid', () => {
    const entry = registry.get('account')!;
    expect(entry.version).toBe(2);
    expect(useAccount.getState().kids).toEqual([]);
  });
});
