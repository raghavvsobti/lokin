import { listFallback } from '../routes';

describe('detail screens opened without an item', () => {
  it('NAV-Fallback-01 a detail screen with no id goes to its list; with an id, or any other screen, stays', () => {
    expect(listFallback('/ClothItem', {})).toBe('/Wardrobe');
    expect(listFallback('/Person', { id: '' })).toBe('/squad');
    expect(listFallback('/SalonVisit', {})).toBe('/Salon');
    expect(listFallback('/ClothItem', { id: 'abc' })).toBeNull();
    expect(listFallback('/Water', {})).toBeNull();
    expect(listFallback('/', {})).toBeNull();
  });
});
