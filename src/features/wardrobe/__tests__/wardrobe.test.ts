import { dayKey, now } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { registry } from '@/lib/registry';
import { backText, fitLabel, laundryValue, leastWorn, pieceName, wardrobeText } from '../logic';
import { shoeConvert, parseShoe, sizeChoices } from '../sizes';
import { clothStats, inWash, migrateV3, pieces, seed, sortedFits, timesWorn, useWardrobe, type ClothInput } from '../store';

const piece = (over: Partial<ClothInput> = {}): ClothInput => ({ name: 'Tee', cat: 'Shirt', color: '#1d1d1f', size: 'M', count: 1, season: 'All year', brand: '', photos: [], ...over });

beforeEach(() => {
  useTestClock('2026-12-10T10:00:00');
  registry.resetAll();
});

describe('wardrobe store', () => {
  it('DRIP-Wardrobe-03 pieces adds up counts', () => {
    const a = useWardrobe.getState();
    a.add(piece({ count: 2 }));
    a.add(piece({ name: 'Jeans', cat: 'Jeans', count: 3 }));
    expect(pieces(useWardrobe.getState().items)).toBe(5);
  });

  it('DRIP-Wardrobe-07 a soft deleted piece is not counted', () => {
    const a = useWardrobe.getState();
    const id = a.add(piece({ count: 2 }));
    a.add(piece({ count: 1 }));
    a.remove(id);
    expect(pieces(useWardrobe.getState().items)).toBe(1);
    a.restore(id);
    expect(pieces(useWardrobe.getState().items)).toBe(3);
  });

  it('DRIP-Wardrobe-11 the text for no pieces has a header and no recent fits', () => {
    const t = wardrobeText([], [], []);
    expect(t).toContain('0 pieces');
    expect(t).not.toContain('Recent fits');
  });

  it('first run is empty and the demo seed is relative to today', () => {
    expect(useWardrobe.getState().items).toEqual([]);
    const s = seed(now());
    expect(s.items.length).toBeGreaterThan(0);
    expect(s.fits.every((f) => dayKey(f.at) <= dayKey())).toBe(true);
  });

  it('DRIP-ClothAdd-17 an edit moves updatedAt and keeps createdAt', () => {
    const a = useWardrobe.getState();
    const id = a.add(piece());
    const first = useWardrobe.getState().items[0];
    useTestClock('2026-12-10T11:00:00');
    a.update(id, { name: 'Tee two' });
    const next = useWardrobe.getState().items[0];
    expect(next.createdAt).toBe(first.createdAt);
    expect(next.updatedAt).toBeGreaterThan(first.updatedAt);
  });
});

describe('sizes', () => {
  it('DRIP-ClothAdd-07 UK 9 is EU 43', () => {
    expect(shoeConvert(9, 'UK', 'EU')).toBe(43);
    expect(shoeConvert(43, 'EU', 'UK')).toBe(9);
  });
  it('DRIP-ClothAdd-05 jeans use waists 24 to 46', () => {
    const w = sizeChoices('Jeans')!;
    expect(w[0]).toBe('24');
    expect(w[w.length - 1]).toBe('46');
  });
  it('DRIP-ClothAdd-06 a stored shoe size parses back', () => {
    expect(parseShoe('UK 9')).toEqual({ system: 'UK', value: '9' });
    expect(parseShoe('UK 9.5')).toEqual({ system: 'UK', value: '9.5' });
    expect(parseShoe('M')).toBeNull();
  });
});

describe('wears and fits', () => {
  it('DRIP-ClothItem-03 wears and last worn come from the records', () => {
    const a = useWardrobe.getState();
    const id = a.add(piece());
    a.wore(id, Date.parse('2026-12-01T10:00:00'));
    a.wore(id, Date.parse('2026-12-08T10:00:00'));
    a.wore(id, Date.parse('2026-12-05T10:00:00'));
    const s = useWardrobe.getState();
    const st = clothStats(id, s.wears, s.fits);
    expect(st.wears).toBe(3);
    expect(dayKey(st.lastWorn!)).toBe('2026-12-08');
  });

  it('DRIP-ClothItem-10 a wash that ended yesterday is clean, today is still in the wash', () => {
    expect(inWash({ washUntil: '2026-12-09' }, '2026-12-10')).toBe(false);
    expect(inWash({ washUntil: '2026-12-10' }, '2026-12-10')).toBe(true);
    expect(inWash({ washUntil: null }, '2026-12-10')).toBe(false);
  });

  it('DRIP-FitAdd-12 one fit and one wear per piece in one update', () => {
    const a = useWardrobe.getState();
    const ids = ['a', 'b', 'c'].map((n) => a.add(piece({ name: n })));
    let updates = 0;
    const off = useWardrobe.subscribe(() => { updates += 1; });
    a.logFit({ at: now(), occasion: 'Home', clothIds: ids, photo: null, rating: null, washIds: [] });
    off();
    const s = useWardrobe.getState();
    expect(updates).toBe(1);
    expect(s.fits).toHaveLength(1);
    expect(s.wears.filter((w) => w.fitId === s.fits[0].id)).toHaveLength(3);
  });

  it('DRIP-FitAdd-11 a worn shirt goes to the wash for three days', () => {
    const a = useWardrobe.getState();
    const id = a.add(piece());
    a.logFit({ at: now(), occasion: 'Home', clothIds: [id], photo: null, rating: null, washIds: [id] });
    expect(useWardrobe.getState().items[0].washUntil).toBe('2026-12-13');
  });

  it('DRIP-FitAdd-08 a backdated fit does not move last worn earlier', () => {
    const a = useWardrobe.getState();
    const id = a.add(piece());
    a.wore(id, Date.parse('2026-12-09T10:00:00'));
    a.logFit({ at: Date.parse('2026-12-07T10:00:00'), occasion: 'Home', clothIds: [id], photo: null, rating: null, washIds: [] });
    const s = useWardrobe.getState();
    expect(dayKey(clothStats(id, s.wears, s.fits).lastWorn!)).toBe('2026-12-09');
  });

  it('DRIP-FitAdd-15 editing a fit keeps its id and rewrites its wears', () => {
    const a = useWardrobe.getState();
    const [x, y] = ['x', 'y'].map((n) => a.add(piece({ name: n })));
    const fid = a.logFit({ at: now(), occasion: 'Home', clothIds: [x], photo: null, rating: null, washIds: [] });
    useTestClock('2026-12-10T12:00:00');
    a.editFit(fid, { at: now(), occasion: 'Office', clothIds: [y], photo: null, rating: 'Fire', washIds: [] });
    const s = useWardrobe.getState();
    expect(s.fits).toHaveLength(1);
    expect(s.fits[0]).toMatchObject({ id: fid, occasion: 'Office', rating: 'Fire' });
    expect(s.wears.filter((w) => w.fitId === fid).map((w) => w.clothId)).toEqual([y]);
  });

  it('DRIP-Outfit-04 the same set in a different order counts as the same fit', () => {
    const a = useWardrobe.getState();
    const [x, y] = ['x', 'y'].map((n) => a.add(piece({ name: n })));
    a.logFit({ at: now(), occasion: 'Home', clothIds: [x, y], photo: null, rating: null, washIds: [] });
    a.logFit({ at: now() + 1000, occasion: 'Home', clothIds: [y, x], photo: null, rating: null, washIds: [] });
    const fits = sortedFits(useWardrobe.getState().fits);
    expect(timesWorn(fits[0], useWardrobe.getState().fits)).toBe(2);
    expect(timesWorn(fits[1], useWardrobe.getState().fits)).toBe(2);
  });

  it('DRIP-Outfit-08 deleting a fit removes its wears and undo brings them back', () => {
    const a = useWardrobe.getState();
    const x = a.add(piece());
    const fid = a.logFit({ at: now(), occasion: 'Home', clothIds: [x], photo: null, rating: null, washIds: [] });
    a.removeFit(fid);
    let s = useWardrobe.getState();
    expect(clothStats(x, s.wears, s.fits).wears).toBe(0);
    a.restoreFit(fid);
    s = useWardrobe.getState();
    expect(clothStats(x, s.wears, s.fits).wears).toBe(1);
  });

  it('DRIP-ClothItem-15 a deleted piece stays in the fit as (removed)', () => {
    const a = useWardrobe.getState();
    const [x, y] = ['Blue shirt', 'Jeans'].map((n) => a.add(piece({ name: n })));
    a.logFit({ at: now(), occasion: 'Home', clothIds: [x, y], photo: null, rating: null, washIds: [] });
    a.remove(x);
    const s = useWardrobe.getState();
    expect(s.fits).toHaveLength(1);
    expect(pieceName(x, s.items)).toBe('Blue shirt (removed)');
    expect(fitLabel(s.fits[0], s.items)).toContain('(removed)');
  });

  it('DRIP-ClothItem-17 a piece deleted 31 days ago is purged with its photos', () => {
    const a = useWardrobe.getState();
    const photo = { id: 'p1', path: 'media/wardrobe/p1.jpg', kind: 'photo' as const, mime: 'image/jpeg', bytes: 10, createdAt: 0 };
    const id = a.add(piece({ photos: [photo] }));
    a.remove(id);
    useTestClock('2027-01-10T10:00:00');
    const gone = a.purge(now());
    expect(gone.map((p) => p.id)).toEqual(['p1']);
    expect(useWardrobe.getState().items).toEqual([]);
  });

  it('DRIP-ClothItem-17b a piece deleted yesterday is kept', () => {
    const a = useWardrobe.getState();
    const id = a.add(piece());
    a.remove(id);
    useTestClock('2026-12-11T10:00:00');
    a.purge(now());
    expect(useWardrobe.getState().items).toHaveLength(1);
  });
});

describe('laundry text', () => {
  it('DRIP-Outfit-10 due today reads Back today', () => expect(backText('2026-12-10', '2026-12-10')).toBe('Back today'));
  it('DRIP-Outfit-11 ten days out reads a date, not a weekday', () => {
    expect(backText('2026-12-20', '2026-12-10')).toMatch(/20/);
    expect(backText('2026-12-20', '2026-12-10')).not.toMatch(/Sunday|Saturday/);
    expect(backText('2026-12-12', '2026-12-10')).toBe('Back Saturday');
  });
  it('DRIP-ClothItem-08 the laundry row reads the back day', () => {
    expect(laundryValue({ washUntil: '2026-12-11' }, '2026-12-10')).toBe('Yes, back Fri');
    expect(laundryValue({ washUntil: null }, '2026-12-10')).toBe('No');
  });
  it('DRIP-Wardrobe-04 worn least leaves out what is in the wash', () => {
    const a = useWardrobe.getState();
    a.add(piece({ name: 'Old' }));
    const w = a.add(piece({ name: 'Washing' }));
    a.setWash(w, '2026-12-12');
    const s = useWardrobe.getState();
    expect(leastWorn(s.items, s.wears, s.fits, 3, '2026-12-10').map((x) => x.name)).toEqual(['Old']);
  });
});

describe('migration', () => {
  it('migrates v2 and synthesizes wears from fits, dropping cache photos', () => {
    const out = migrateV3({
      items: [{ id: 'a', name: 'Jacket', cat: 'Jacket', color: '#34435a', size: 'M', count: 1, season: 'Winter', brand: '', photos: ['file:///cache/x.jpg'], washUntil: null, addedAt: '2026-11-01T00:00:00.000Z', wears: 30, lastWorn: null, fitChecks: 1 }],
      fits: [{ id: 'f', date: '2026-12-01T10:00:00.000Z', place: 'Office', items: ['a'], times: 1, rating: 'Fire', wash: false }],
    }) as { items: { photos: unknown[] }[]; wears: unknown[]; fits: unknown[] };
    expect(out.items[0].photos).toEqual([]);
    expect(out.fits).toHaveLength(1);
    expect(out.wears).toHaveLength(1);
  });

  it('FOUND-Store-08 old counts stay on the piece without making up wear records', () => {
    const out = migrateV3({
      items: [{ id: 'a', name: 'Jacket', cat: 'Jacket', color: '#34435a', size: 'M', count: 1, season: 'Winter', brand: '', photos: [], addedAt: '2026-11-01T00:00:00.000Z', wears: 7, lastWorn: '2026-12-05T19:00:00.000Z', fitChecks: 3 },
        { id: 'b', name: 'Tee', cat: 'Shirt', color: '#1d1d1f', size: 'M', count: 1, season: 'All year', brand: '', photos: [], addedAt: '2026-11-01T00:00:00.000Z', wears: 0, fitChecks: 0 }],
      fits: [{ id: 'f', date: '2026-12-01T10:00:00.000Z', place: 'Office', items: ['a'], times: 1, rating: 'Fire' }],
    }) as unknown as { items: Parameters<typeof clothStats>[0][]; wears: Parameters<typeof clothStats>[1]; fits: Parameters<typeof clothStats>[2] };
    expect(out.wears.map((w) => w.fitId)).toEqual(['f']);
    const st = clothStats(out.items[0], out.wears, out.fits);
    expect(st.wears).toBe(7);
    expect(st.fitChecks).toBe(3);
    expect(dayKey(st.lastWorn!)).toBe('2026-12-05');
    expect(clothStats(out.items[1], out.wears, out.fits)).toEqual({ wears: 0, lastWorn: null, fitChecks: 0 });
    expect(out.items[1]).not.toHaveProperty('before');
  });
});
