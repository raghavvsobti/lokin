import { deckOf, fromContact, numbersOf, splitNumbers } from '../links';
import { mergeIn, twinsOf } from '../merge';
import { empty, useSquad, type Person } from '../store';
import { buildRoster, match } from '../talk-match';

const S = () => useSquad.getState();
const add = (o: Partial<Person>) => S().addPerson({ name: 'Asha', rel: 'Friend', ...o } as never);
const get = (id: string) => S().people.find((p) => p.id === id)!;
beforeEach(() => useSquad.setState(empty()));

describe('more than one number', () => {
  it('SQUAD-Merge-01 a contact brings every number, mobile first, one number once however it is written', () => {
    const c = fromContact({ name: 'Asha', phoneNumbers: [{ label: 'work', number: '04 555 1234' }, { label: 'mobile', number: '+971 50 123 4567' }, { label: 'home', number: '050 123 4567' }] });
    expect(numbersOf(c)).toEqual(['+971 50 123 4567', '04 555 1234']);
    expect(splitNumbers(['', undefined, ' '])).toEqual({ phone: undefined, phones: undefined });
  });

  it('SQUAD-Merge-02 a call from any of their numbers is theirs', () => {
    const rows = buildRoster([{ id: 'a', name: 'Asha', phone: '+971501234567', phones: ['+919820011111'] }, { id: 'b', name: 'Bela', phone: '+971509990000' }]);
    expect(match(rows, null, '098200 11111')?.id).toBe('a');
    expect(match(rows, null, '0501234567')?.id).toBe('a');
  });

  it('SQUAD-Merge-03 the deck folds one person saved twice into one card, and hides contacts whose second number is in Squad', () => {
    const cards = [{ id: '1', name: 'Asha', phone: '+971501112222' }, { id: '2', name: 'asha', phone: '+919820011111' }, { id: '3', name: 'Work Bela', phone: '045551234', phones: ['0509990000'] }];
    const deck = deckOf(cards, [{ name: 'Bela', phone: '1112223334', phones: ['+971509990000'], deletedAt: null }], []);
    expect(deck).toHaveLength(1);
    expect(deck[0]).toMatchObject({ id: '1', ids: ['2'], phone: '+971501112222', phones: ['+919820011111'] });
    expect(deckOf(cards.slice(0, 2), [{ name: 'A', contactId: '1', contactIds: ['2'], deletedAt: null }], [])).toEqual([]);
  });
});

describe('merge', () => {
  it('SQUAD-Merge-04 keeps the first person, fills blanks, keeps every number, moves calls and texts', () => {
    const a = add({ phone: '+971501234567', city: 'Dubai', tz: 'Asia/Dubai', contactId: 'c1' });
    const b = add({ name: 'Asha Work', phone: '+919820011111', city: 'Delhi', tz: 'Asia/Kolkata', birthday: { d: 3, m: 2 }, everyDays: 14, contactId: 'c2' });
    S().addTalk(b, 'Pottery');
    const call = S().logCall(b);
    useSquad.setState({ texts: [{ id: 't', personId: b, at: 1, app: 'sms', count: 1, key: 'k', createdAt: 1, updatedAt: 1, deletedAt: null }] });
    const before = get(a);
    const undo = mergeIn(a, b);
    expect(get(a)).toMatchObject({ name: 'Asha', city: 'Dubai', tz: 'Asia/Dubai', birthday: { d: 3, m: 2 }, everyDays: 14, phone: '+971501234567', phones: ['+919820011111'], contactId: 'c1', contactIds: ['c2'] });
    expect(get(a).talk).toHaveLength(1);
    expect(get(b).deletedAt).not.toBeNull();
    expect(S().calls.find((c) => c.id === call)!.personId).toBe(a);
    expect(S().texts![0]!.personId).toBe(a);
    undo();
    expect(get(a)).toEqual({ ...before, updatedAt: expect.any(Number) });
    expect(get(b)).toMatchObject({ deletedAt: null, name: 'Asha Work' });
    expect(S().calls.find((c) => c.id === call)!.personId).toBe(b);
    expect(S().texts![0]!.personId).toBe(b);
  });

  it('SQUAD-Merge-05 a person cannot be merged into themselves or into nobody', () => {
    const a = add({});
    const people = S().people;
    mergeIn(a, a)();
    mergeIn(a, 'x')();
    expect(S().people).toBe(people);
  });

  it('SQUAD-Merge-06 doubles are found by a shared number, the same name, or one name inside the other', () => {
    const a = add({ name: 'Rohan', phone: '+971501234567' });
    const ids = [add({ name: 'Rohan Mehta' }), add({ name: 'RO', phone: '1', phones: ['0501234567'] }), add({ name: 'rohan ' })];
    add({ name: 'Rohana' });
    expect(twinsOf(get(a), S().people).map((p) => p.id)).toEqual(ids);
  });

  it('SQUAD-Merge-07 undoing a delete brings the texts back too', () => {
    const a = add({});
    useSquad.setState({ texts: [{ id: 't', personId: a, at: 1, app: 'sms', count: 1, key: 'k', createdAt: 1, updatedAt: 1, deletedAt: null }] });
    S().deletePerson(a);
    expect(S().texts![0]!.deletedAt).not.toBeNull();
    S().restorePerson(a);
    expect(S().texts![0]!.deletedAt).toBeNull();
  });
});
