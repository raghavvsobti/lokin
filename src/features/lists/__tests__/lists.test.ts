import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { useTestClock } from '../../../../test/clock';
import { addFromSupply, addShop, detachSupply, removeSupplyItems } from '../actions';
import { cleanLink, nameSuggestions, shopText } from '../logic';
import { suggest, tripDates } from '../packing';
import { migrateV3, nights, seed, sortedWishes, useLists } from '../store';
import '../selectors';

beforeEach(() => {
  useTestClock('2026-12-10T10:00:00');
  registry.resetAll();
});

const base = { aisle: 'Dairy', qty: 1, note: '' };

describe('shopping', () => {
  it('DRIP-Things-02 to buy counts unticked shopping items only', () => {
    const a = useLists.getState();
    a.addShop({ ...base, name: 'Milk' });
    a.addShop({ ...base, name: 'Bread' });
    const c = a.addShop({ ...base, name: 'Curd' });
    a.toggleShop(c);
    a.addWish({ name: 'Lamp', link: '', priority: 'Low', note: '' });
    a.addWish({ name: 'Shoes', link: '', priority: 'High', note: '' });
    expect(stat('lists.toBuy')).toBe(2);
    expect(stat('lists.wishes')).toBe(2);
  });

  it('DRIP-Lists-15 Quick Add lands on Shopping with aisle Other', () => {
    addShop({ name: ' milk ' });
    const item = useLists.getState().shop[0];
    expect(item).toMatchObject({ name: 'milk', aisle: 'Other', qty: 1, source: 'manual' });
  });

  it('a source can be named', () => {
    addShop({ name: 'milk', source: 'quick' });
    expect(useLists.getState().shop[0].source).toBe('quick');
  });

  it('DRIP-Lists-05 clear bought hides them and undo brings them back ticked', () => {
    const a = useLists.getState();
    const ids = ['a', 'b'].map((n) => a.addShop({ ...base, name: n }));
    ids.forEach((id) => a.toggleShop(id));
    const gone = a.clearBought();
    expect(gone).toHaveLength(2);
    expect(useLists.getState().shop.filter((i) => i.deletedAt === null)).toHaveLength(0);
    a.restoreMany(gone);
    const back = useLists.getState().shop.filter((i) => i.deletedAt === null);
    expect(back).toHaveLength(2);
    expect(back.every((i) => i.done)).toBe(true);
  });

  it('DRIP-Lists-10 wishes sort High, Medium, Low', () => {
    const a = useLists.getState();
    a.addWish({ name: 'low', link: '', priority: 'Low', note: '' });
    a.addWish({ name: 'high', link: '', priority: 'High', note: '' });
    a.addWish({ name: 'mid', link: '', priority: 'Medium', note: '' });
    expect(sortedWishes(useLists.getState().wish).map((w) => w.name)).toEqual(['high', 'mid', 'low']);
  });

  it('DRIP-Lists-11 moving a wish files it under Other and undo puts it back', () => {
    const a = useLists.getState();
    const w = a.addWish({ name: 'Lamp', link: '', priority: 'Low', note: '' });
    const shopId = a.moveWish(w)!;
    let s = useLists.getState();
    expect(s.shop.find((i) => i.id === shopId)).toMatchObject({ name: 'Lamp', aisle: 'Other', source: 'wish' });
    expect(sortedWishes(s.wish)).toHaveLength(0);
    a.undoMoveWish(w, shopId);
    s = useLists.getState();
    expect(sortedWishes(s.wish)).toHaveLength(1);
    expect(s.shop.filter((i) => i.deletedAt === null)).toHaveLength(0);
  });

  it('DRIP-Lists-13 a bare https:// is refused and a good link is kept', () => {
    expect(cleanLink('https://')).toEqual({ link: '', error: 'That link does not look right.' });
    expect(cleanLink('foo').error).toBeTruthy();
    expect(cleanLink('')).toEqual({ link: '', error: null });
    expect(cleanLink('https://a.com').link).toBe('https://a.com/');
    expect(cleanLink('a.com/x').error).toBeNull();
  });

  it('DRIP-ListAdd-11 suggests up to three earlier names by prefix', () => {
    expect(nameSuggestions('mi', ['Milk', 'Mint', 'Bread', 'Mince', 'Millet'])).toEqual(['Milk', 'Mint', 'Mince']);
    expect(nameSuggestions('', ['Milk'])).toEqual([]);
  });

  it('DRIP-Lists-19 shared text holds unticked items only', () => {
    const a = useLists.getState();
    a.addShop({ ...base, name: 'Milk', qty: 2 });
    const c = a.addShop({ ...base, name: 'Curd' });
    a.toggleShop(c);
    const t = shopText(useLists.getState().shop);
    expect(t).toContain('Milk x2');
    expect(t).not.toContain('Curd');
  });

  it('DRIP-ListAdd-05 an edit keeps the id and moves updatedAt', () => {
    const a = useLists.getState();
    const id = a.addShop({ ...base, name: 'Milk' });
    const before = useLists.getState().shop[0];
    useTestClock('2026-12-10T11:00:00');
    a.updateShop(id, { name: 'Oat milk' });
    const after = useLists.getState().shop[0];
    expect(after.id).toBe(before.id);
    expect(after.updatedAt).toBeGreaterThan(before.updatedAt);
    expect(after.createdAt).toBe(before.createdAt);
  });

  it('DRIP-ListAdd-07 a new aisle is saved and offered again', () => {
    useLists.getState().addAisle('Pharmacy');
    useLists.getState().addAisle('Pharmacy');
    expect(useLists.getState().aisles).toEqual(['Pharmacy']);
  });
});

describe('supplies contract', () => {
  it('one open item per supply, removed when bought, detached when the supply goes', () => {
    expect(addFromSupply({ id: 's1', name: 'Dishwash', aisle: 'Home' })).toBe('added');
    expect(addFromSupply({ id: 's1', name: 'Dishwash', aisle: 'Home' })).toBe('exists');
    expect(stat('lists.onList', 's1')).toBe(true);
    expect(removeSupplyItems('s1')).toBe(1);
    expect(stat('lists.onList', 's1')).toBe(false);
    addFromSupply({ id: 's2', name: 'Soap' });
    detachSupply('s2');
    expect(useLists.getState().shop[0].sourceId).toBeNull();
  });
});

describe('trips', () => {
  it('DRIP-Packing-03 four days: 2 tops, 2 bottoms, 4 underwear', () => {
    const names = suggest(3).map((i) => i.name);
    expect(names).toEqual(expect.arrayContaining(['4 underwear', '2 tops', '2 bottoms']));
  });
  it('DRIP-Packing-04 ten days caps at 7 and says laundry', () => {
    const list = suggest(9);
    expect(list[0].name).toBe('7 underwear');
    expect(list[0].sub).toMatch(/laundry/i);
  });
  it('DRIP-Packing-13 no nights reads day trip', () => expect(tripDates({ from: '2026-12-14', to: '2026-12-14' })).toMatch(/day trip$/));
  it('DRIP-Packing-14 31 Dec to 2 Jan spans the year', () => {
    const t = tripDates({ from: '2026-12-31', to: '2027-01-02' });
    expect(t).toMatch(/December.*January/);
    expect(t).toMatch(/2 nights$/);
    expect(t).not.toMatch(/202\d/);
  });
  it('DRIP-Packing-24 one month reads December 16 to 18', () => expect(tripDates({ from: '2026-12-16', to: '2026-12-18' })).toBe('December 16 to 18, 2 nights'));
  it('DRIP-Packing-15 nights are calendar days across the clock change', () => {
    expect(nights({ from: '2027-03-28', to: '2027-03-30' })).toBe(2);
    expect(nights({ from: '2026-10-24', to: '2026-10-26' })).toBe(2);
  });
  it('DRIP-Packing-11 the same place saved twice keeps one template, newest wins', () => {
    const a = useLists.getState();
    const t = a.addTrip({ place: 'Goa', from: '2026-12-20', to: '2026-12-22', items: [{ name: 'Hat' }] });
    a.saveTemplate(t);
    a.addPack(t, { name: 'Sunscreen' });
    a.saveTemplate(t);
    const tpls = useLists.getState().templates.filter((x) => x.deletedAt === null);
    expect(tpls).toHaveLength(1);
    expect(tpls[0].items.map((i) => i.name)).toContain('Sunscreen');
  });
  it('DRIP-Things-10 a trip with everything packed is not unpacked', () => {
    const a = useLists.getState();
    const t = a.addTrip({ place: 'Goa', from: '2026-12-15', to: '2026-12-16', items: [{ name: 'Hat' }] });
    expect(stat('trips.unpacked')).toBe(1);
    a.togglePack(t, useLists.getState().trips[0].items[0].id);
    expect(stat('trips.unpacked')).toBe(0);
  });
  it('DRIP-Things-04 past trips are not upcoming', () => {
    const a = useLists.getState();
    a.addTrip({ place: 'Old', from: '2026-11-01', to: '2026-11-03', items: [] });
    a.addTrip({ place: 'New', from: '2026-12-20', to: '2026-12-22', items: [] });
    expect(stat('trips.upcoming')!.map((t) => t.place)).toEqual(['New']);
  });
  it('DRIP-Packing-08 removing an item can be undone', () => {
    const a = useLists.getState();
    const t = a.addTrip({ place: 'Goa', from: '2026-12-20', to: '2026-12-22', items: [{ name: 'Hat' }] });
    const item = useLists.getState().trips[0].items[0].id;
    a.removePack(t, item);
    expect(useLists.getState().trips[0].items[0].deletedAt).not.toBeNull();
    a.restorePack(t, item);
    expect(useLists.getState().trips[0].items[0].deletedAt).toBeNull();
  });
});

describe('seed and migration', () => {
  it('first run is empty, the demo seed uses days relative to today', () => {
    expect(useLists.getState().shop).toEqual([]);
    expect(seed(Date.parse('2027-02-01T10:00:00')).trips[0].from).toBe('2027-02-05');
  });
  it('migrates v2 shop and trips to records', () => {
    const out = migrateV3({
      shop: [{ id: 'm', name: 'Milk', aisle: 'Dairy', qty: 1, note: '', done: false, photo: 'file:///cache/x.jpg' }],
      wish: [{ id: 'w', name: 'Lamp', link: '', priority: 'Low', note: '' }],
      trips: [{ id: 't', place: 'Mumbai', from: '2026-12-14T00:00:00', to: '2026-12-16T00:00:00', items: [{ id: 'i', name: 'Charger', sub: '', done: true }] }],
    }) as { shop: { photo: unknown; createdAt: number }[]; trips: { from: string }[] };
    expect(out.shop[0].photo).toBeNull();
    expect(typeof out.shop[0].createdAt).toBe('number');
    expect(out.trips[0].from).toBe('2026-12-14');
  });
});
