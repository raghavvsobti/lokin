/** What the v1 and v2 builds of Adulting saved, for the migration to v3. */
import { dropShifted } from '@/features/care/legacy';

type V1Chore = { id: string; name: string; for: string; everyMonths: number; lastDone: string; remindDays: number; note?: string; bill?: { uri: string; name: string; pages?: number }; remindId?: string | null };
type V1Warranty = { id: string; name: string; until: string; note?: string };

export const V1_CHORES = [
  { id: 'puc', name: 'Car PUC', for: 'Car', everyMonths: 12, lastDone: '2024-12-27', remindDays: 14, note: 'Renew at any test centre' },
  { id: 'service', name: 'Car service', for: 'Car', everyMonths: 6, lastDone: '2025-07-15', remindDays: 14 },
  { id: 'ac', name: 'AC cleaning', for: 'Home', everyMonths: 4, lastDone: '2025-11-10', remindDays: 14 },
];
export const V1_WARRANTIES = [{ id: 'wm', name: 'Washing machine', until: '2028-04-30', note: 'Bill in your vault' }];

/** Step 2: drop the v1 sample chores and warranty when nobody touched them. */
export function dropV1Seed(old: { chores?: V1Chore[]; warranties?: V1Warranty[] }) {
  return {
    ...old,
    chores: dropShifted(old.chores ?? [], V1_CHORES, ['remindId']),
    warranties: dropShifted(old.warranties ?? [], V1_WARRANTIES),
  };
}

/** `Car PUC` is a PUC, `Car service` a service. Names the person typed stay `other`. */
export function kindOfName(name: string, forWhat: string): 'puc' | 'insurance' | 'service' | 'other' {
  if (forWhat !== 'Car') return 'other';
  const n = name.trim().toLowerCase();
  if (n === 'car puc' || n === 'puc') return 'puc';
  if (n === 'car service' || n === 'service') return 'service';
  if (n.includes('insurance')) return 'insurance';
  return 'other';
}

const legacyFile = (uri: string, name: string, at: number) => ({
  id: `legacy-${uri.length}-${name.length}`, path: uri, kind: 'file' as const, mime: 'application/octet-stream', bytes: 0, name, createdAt: at, legacy: true,
});

/** v2 to v3: chores get a kind and a reminder time, warranties and logs become records. */
export function migrateV3(old: { chores?: V1Chore[]; warranties?: V1Warranty[] }, at: number) {
  return {
    chores: (old.chores ?? []).map((c) => ({
      id: c.id, createdAt: at, updatedAt: at, deletedAt: null, name: c.name, for: c.for, kind: kindOfName(c.name, c.for),
      everyMonths: c.everyMonths, lastDone: c.lastDone, remindDays: c.remindDays, remindMin: 540,
      ...(c.note ? { note: c.note } : {}), ...(c.bill?.uri ? { bill: legacyFile(c.bill.uri, c.bill.name, at) } : {}),
    })),
    logs: [],
    warranties: (old.warranties ?? []).map((w) => ({
      id: w.id, createdAt: at, updatedAt: at, deletedAt: null, name: w.name, until: w.until, ...(w.note ? { note: w.note } : {}),
    })),
  };
}
