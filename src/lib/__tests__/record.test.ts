import { create, live, purgeTombstones, remove, touch, unremove, upsert, type BaseRecord } from '../record';

let mockNow = 1000;
jest.mock('../time', () => ({ now: () => mockNow }));
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));

type Item = BaseRecord & { title: string };
const DAY = 864e5;

describe('record', () => {
  beforeEach(() => {
    mockNow = 1000;
  });

  it('FOUND-Record-01 create stamps times, null deletedAt and a UUID', () => {
    const r = create<Item>({ title: 'a' });
    expect(r.createdAt).toBe(1000);
    expect(r.updatedAt).toBe(1000);
    expect(r.deletedAt).toBeNull();
    expect(r.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(create<Item>({ title: 'b', id: 'seed:x:y' }).id).toBe('seed:x:y');
  });

  it('FOUND-Record-02 touch moves updatedAt only and never mutates', () => {
    const r = create<Item>({ title: 'a' });
    const frozen = JSON.stringify(r);
    mockNow = 2000;
    const t = touch(r, { title: 'b' });
    expect(t.updatedAt).toBe(2000);
    expect(t.createdAt).toBe(1000);
    expect(t.id).toBe(r.id);
    expect(t.title).toBe('b');
    expect(JSON.stringify(r)).toBe(frozen);
  });

  it('FOUND-Record-03 remove sets deletedAt and live hides it', () => {
    const r = create<Item>({ title: 'a' });
    mockNow = 1500;
    const gone = remove(r);
    expect(gone.deletedAt).toBe(1500);
    expect(live([gone])).toEqual([]);
    expect(live([r])).toEqual([r]);
  });

  it('FOUND-Record-04 unremove clears deletedAt and moves updatedAt', () => {
    const gone = remove(create<Item>({ title: 'a' }), 1500);
    mockNow = 1800;
    const back = unremove(gone);
    expect(back.deletedAt).toBeNull();
    expect(back.updatedAt).toBe(1800);
  });

  it('FOUND-Record-05 purgeTombstones drops tombstones older than 30 days', () => {
    const old = remove(create<Item>({ title: 'old' }, 0), 0);
    const recent = remove(create<Item>({ title: 'recent' }, 0), 29 * DAY);
    const alive = create<Item>({ title: 'alive' }, 0);
    const out = purgeTombstones([old, recent, alive], 31 * DAY);
    expect(out).toEqual([recent, alive]);
  });

  it('upsert replaces by id or appends', () => {
    const a = create<Item>({ title: 'a' });
    const b = create<Item>({ title: 'b' });
    expect(upsert([a], b)).toEqual([a, b]);
    expect(upsert([a, b], { ...a, title: 'z' })).toEqual([{ ...a, title: 'z' }, b]);
  });
});
