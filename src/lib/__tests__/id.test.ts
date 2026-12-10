import { newId, seedId } from '../id';

jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));

describe('id', () => {
  it('FOUND-Id-01 newId gives unique UUID v4 values', () => {
    const re = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const ids = new Set<string>();
    for (let i = 0; i < 10000; i++) {
      const id = newId();
      expect(id).toMatch(re);
      ids.add(id);
    }
    expect(ids.size).toBe(10000);
  });

  it('FOUND-Id-02 seedId joins store and slug', () => {
    expect(seedId('account', 'mira')).toBe('seed:account:mira');
  });
});
