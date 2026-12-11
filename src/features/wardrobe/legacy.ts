/** The wardrobe as builds before the drip rewrite saved it (store version 2). Only migrations read this. */
export type LegacyCloth = {
  id: string; name: string; cat: string; color: string; size: string; count: number; season: string; brand: string;
  photos: string[]; washUntil?: string; wears: number; lastWorn?: string; fitChecks: number; addedAt: string;
};
export type LegacyFit = { id: string; date: string; place: string; items: string[]; photo?: string; rating: string; times: number; label?: string };
export type LegacyWardrobe = { items: LegacyCloth[]; fits: LegacyFit[]; draft: unknown[] };

const piece = (id: string, name: string, cat: string, color: string, size: string, count: number, extra: Partial<LegacyCloth> = {}): LegacyCloth => ({
  id, name, cat, color, size, count, season: 'All year', brand: '', photos: [], wears: 0, fitChecks: 0, addedAt: '2026-10-01T10:00:00.000Z', ...extra,
});

/** The v1 sample pieces, so migration 2 can drop the ones the user never changed. */
export const legacySeed = (): LegacyWardrobe => ({
  items: [
    piece('bomber', 'Navy bomber', 'Jacket', '#34435a', 'M', 1, { season: 'Winter', wears: 7, lastWorn: '2026-11-28T19:00:00.000Z', fitChecks: 3, addedAt: '2026-12-07T10:00:00.000Z' }),
    piece('leather', 'Black leather jacket', 'Jacket', '#17140f', 'M', 1, { season: 'Winter', wears: 4 }),
    piece('denimjk', 'Denim jacket', 'Jacket', '#51688a', 'M', 1, { wears: 9 }),
    piece('hoodie', 'Grey hoodie', 'Jacket', '#8a8a90', 'L', 1, { season: 'Winter', wears: 12 }),
    piece('sneakers', 'White sneakers', 'Shoes', '#fafafa', '9', 1, { wears: 30, fitChecks: 3 }),
    piece('loafers', 'Brown loafers', 'Shoes', '#b9773f', '9', 1, { wears: 6 }),
    piece('runners', 'Running shoes', 'Shoes', '#8a8a90', '9', 1, { wears: 20 }),
    piece('boots', 'Black boots', 'Shoes', '#17140f', '9', 1, { season: 'Winter', wears: 3 }),
    piece('sandals', 'Sandals', 'Shoes', '#b9773f', '9', 1, { season: 'Summer', wears: 15 }),
    piece('formal', 'Formal shoes', 'Shoes', '#17140f', '9', 1, { wears: 2 }),
    piece('greyshirt', 'Grey shirt', 'Shirt', '#8a8a90', 'M', 2, { wears: 10, washUntil: '' }),
    piece('jeans', 'Jeans', 'Jeans', '#51688a', '32', 2, { wears: 25, fitChecks: 4, lastWorn: '2026-11-28T19:00:00.000Z' }),
    piece('blackjeans', 'Black jeans', 'Jeans', '#17140f', '32', 2, { wears: 14, washUntil: '' }),
    piece('lightjeans', 'Light jeans', 'Jeans', '#8fa6c4', '32', 1, { season: 'Summer', wears: 5 }),
    piece('whiteshirt', 'White shirt', 'Shirt', '#f4efe6', 'M', 3, { wears: 22, fitChecks: 4, lastWorn: '2026-11-28T19:00:00.000Z' }),
    piece('linen', 'Linen shirt', 'Shirt', '#e9dcc3', 'M', 2, { season: 'Summer', wears: 6 }),
    piece('check', 'Check shirt', 'Shirt', '#c8371e', 'M', 2, { wears: 8 }),
    piece('tee', 'Black tee', 'Shirt', '#17140f', 'M', 2, { wears: 18 }),
  ],
  fits: [
    { id: 'f3', date: '', place: 'Office', items: ['whiteshirt', 'jeans', 'sneakers'], rating: 'Fire', times: 3 },
    { id: 'f2', date: '2026-11-28T19:00:00.000Z', place: 'Asha’s dinner', items: ['bomber', 'whiteshirt', 'jeans'], rating: 'Fire', times: 1, label: 'Navy jacket' },
    { id: 'f1', date: '2026-11-26T09:00:00.000Z', place: 'Office', items: ['whiteshirt', 'jeans'], rating: 'Solid', times: 2, label: 'White shirt, jeans' },
  ],
  draft: [],
});
