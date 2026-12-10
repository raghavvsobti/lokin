/** What the v1 build of Tech flex saved, and its sample gadgets, for the migration to v3. */
import { dropShifted, sampleChildren } from '@/features/care/legacy';
import { addMonths, dayKey } from '@/lib/time';

/** The four v1 sample gadgets as the first build wrote them (dates are the artboard days, moved at install). */
export const V1_SEED = [
  { id: 'laptop', name: 'Laptop', type: 'Laptop', note: 'Work and everything else', photos: [], bill: { uri: '', name: 'Croma bill', pages: 1 }, boughtOn: '2025-03-12', price: 84990, store: 'Croma, Bandra', model: '14 inch, 16 GB', serial: 'C02XK4R8MD6T', warrantyUntil: '2026-03-12', warrantyRemind: true, services: [{ date: '2025-09-20', what: 'Keyboard cleaning', price: 0 }] },
  { id: 'phone', name: 'Phone', type: 'Phone', photos: [], boughtOn: '2024-09-21', price: 69900, store: 'Apple store, BKC', model: '128 GB, purple', serial: 'F2LZ81QKN72J', warrantyUntil: '2025-09-21', warrantyRemind: false, services: [] },
  { id: 'headphones', name: 'Headphones', type: 'Audio', photos: [], bill: { uri: '', name: 'Amazon invoice', pages: 1 }, boughtOn: '2025-01-18', price: 24990, store: 'Amazon', model: 'Over-ear, noise cancelling', serial: 'SN4471902283', warrantyUntil: '2027-01-18', warrantyRemind: true, services: [] },
  { id: 'watch', name: 'Watch', type: 'Watch', photos: [], bill: { uri: '', name: 'Reliance Digital bill', pages: 1 }, boughtOn: '2025-06-07', price: 32900, store: 'Reliance Digital', model: '45 mm, GPS', serial: 'H4TQ90PLX1', warrantyUntil: '2026-06-07', warrantyRemind: true, services: [] },
] as const;

type V1Gadget = {
  id: string; name: string; type: string; note?: string; photos?: string[]; bill?: { uri: string; name: string; pages?: number };
  boughtOn: string; price?: number; store?: string; model?: string; serial?: string; warrantyUntil?: string;
  warrantyRemind?: boolean; remindId?: string | null; services?: { date: string; what: string; price?: number }[];
};

/** A file the v1 build kept as a plain uri. It stays where it is, and shows from there. */
const legacyRef = (uri: string, name: string | undefined, kind: 'photo' | 'file', at: number) => ({
  id: `legacy-${Math.abs(hash(uri))}`, path: uri, kind, mime: kind === 'photo' ? 'image/jpeg' : 'application/octet-stream', bytes: 0, createdAt: at, ...(name ? { name } : {}), legacy: true,
});

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

const minor = (n: unknown) => (typeof n === 'number' && n > 0 ? { minor: Math.round(n * 100), currency: 'INR' } : undefined);

/** v2 (one list of gadgets with prices in rupees) to v3 (records, `Money`, services as records). */
export function migrateV3(old: { items?: V1Gadget[] }, at: number) {
  const items = [];
  const services = [];
  for (const g of old.items ?? []) {
    const photos = (g.photos ?? []).filter(Boolean).map((u) => legacyRef(u, undefined, 'photo', at));
    const bill = g.bill?.uri ? legacyRef(g.bill.uri, g.bill.name, 'file', at) : undefined;
    items.push({
      id: g.id, createdAt: at, updatedAt: at, deletedAt: null,
      name: g.name, type: g.type, ...(g.note ? { note: g.note } : {}), photos, ...(bill ? { bill } : {}),
      boughtOn: g.boughtOn, ...(minor(g.price) ? { price: minor(g.price) } : {}),
      ...(g.store ? { store: g.store } : {}), ...(g.model ? { model: g.model } : {}), ...(g.serial ? { serial: g.serial } : {}),
      ...(g.warrantyUntil ? { warrantyUntil: g.warrantyUntil } : {}), warrantyRemind: !!g.warrantyRemind && !!g.warrantyUntil,
      ...(g.warrantyRemind && g.warrantyUntil && addMonths(g.warrantyUntil, -1) > dayKey(at) ? { remindDay: addMonths(g.warrantyUntil, -1) } : {}),
    });
    // A sample gadget the user renamed (same type and serial) keeps going, without the sample service it was born with.
    const own = sampleChildren(g.services, V1_SEED.filter((x) => x.type === g.type && x.serial === g.serial).map((x) => x.services)) ? [] : (g.services ?? []);
    for (const s of own) {
      services.push({ id: `${g.id}:service:${services.length}`, createdAt: at, updatedAt: at, deletedAt: null, gadgetId: g.id, date: s.date, what: s.what, ...(minor(s.price) ? { price: minor(s.price) } : {}) });
    }
  }
  return { items, services };
}

/** Step 2 of the old chain: drop the v1 sample gadgets nobody touched. */
export function dropV1Seed(old: { items?: V1Gadget[] }) {
  return { ...old, items: dropShifted(old.items ?? [], V1_SEED) };
}
