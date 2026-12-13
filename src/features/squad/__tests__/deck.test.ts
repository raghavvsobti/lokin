import { deckOf, type ContactCard } from '../links';

const card = (id: string, name: string, phone?: string): ContactCard => ({ id, name, phone });
const person = (name: string, phone?: string, contactId?: string) => ({ name, phone, contactId, deletedAt: null });

describe('contact swipe deck', () => {
  it('SQUAD-Swipe-01 hides people already in the squad by contact, number (any prefix) or name, and skipped ones', () => {
    const cards = [card('1', 'Kuber Sharma', '+971 50 123 4567'), card('2', 'Asha', '0501234999'), card('3', 'Rohan Mehta'), card('4', 'Neel', '+91 98200 11111'), card('5', 'Papa', '+91 98200 22222')];
    const deck = deckOf(cards, [person('Kuber', '0501234567'), person('Someone', undefined, '2'), person('rohan mehta')], ['4']);
    expect(deck.map((c) => c.id)).toEqual(['5']);
  });

  it('SQUAD-Swipe-02 a deleted person comes back into the deck; a contact saved twice shows once', () => {
    const deck = deckOf([card('1', 'Asha', '+971501112222'), card('9', 'Asha D', '050 111 2222')], [{ ...person('Asha', '+971501112222'), deletedAt: 5 }], []);
    expect(deck.map((c) => c.id)).toEqual(['1']);
  });
});
