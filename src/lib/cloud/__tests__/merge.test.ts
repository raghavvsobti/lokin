import { mergeStore } from '../merge';

const rec = (id: string, updatedAt: number, x: string, deletedAt: number | null = null) => ({ id, createdAt: 1, updatedAt, deletedAt, x });

describe('merging two copies of a store', () => {
  it('SYNC-Merge-01 records merge one by one: the newer edit wins, and records only one side has are kept', () => {
    const local = { items: [rec('a', 5, 'phone'), rec('b', 1, 'old')] };
    const remote = { items: [rec('a', 3, 'web'), rec('b', 9, 'web edit'), rec('c', 2, 'web only')] };
    expect(mergeStore(local, remote, true)).toEqual({ items: [rec('a', 5, 'phone'), rec('b', 9, 'web edit'), rec('c', 2, 'web only')] });
  });

  it('SYNC-Merge-02 a delete is a newer edit, so it travels and nothing comes back', () => {
    const out = mergeStore({ items: [rec('a', 1, 'x')] }, { items: [rec('a', 4, 'x', 4)] }, true) as { items: { deletedAt: number | null }[] };
    expect(out.items[0]!.deletedAt).toBe(4);
  });

  it('SYNC-Merge-03 plain values take the side that changed since the last sync; nested objects merge key by key', () => {
    const local = { theme: 'matcha', quiet: { on: true, from: 600 } };
    const remote = { theme: 'bodega', quiet: { on: false, from: 600 }, extra: 1 };
    expect(mergeStore(local, remote, true)).toEqual({ theme: 'matcha', quiet: { on: true, from: 600 }, extra: 1 });
    expect(mergeStore(local, remote, false)).toEqual({ theme: 'bodega', quiet: { on: false, from: 600 }, extra: 1 });
  });

  it('SYNC-Merge-04 an empty list on one side takes the other side\'s records', () => {
    expect(mergeStore({ items: [] }, { items: [rec('a', 1, 'x')] }, true)).toEqual({ items: [rec('a', 1, 'x')] });
  });
});
