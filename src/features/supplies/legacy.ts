/** What the v1 and v2 builds of Refill radar saved, for the migration to v3. */
import { dropShifted, sampleChildren } from '@/features/care/legacy';

type V1Buy = { id?: string; date: string; price?: number; size?: string; store?: string };
type V1Supply = { id: string; name: string; kind: string; seg?: string; buys?: V1Buy[]; lastsDays: number; remindAt?: number; reminder?: boolean };

const buy = (date: string, price: number, size = '', store = ''): V1Buy => ({ date, price, size, store });
const item = (name: string, kind: string, seg: string, lastsDays: number, buys: V1Buy[], reminder = false) => ({
  id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, kind, seg, buys, lastsDays, remindAt: 25, reminder,
});

/** The twelve v1 sample items. Dates are the artboard days, moved at install. */
export const V1_SEED = [
  item('Toor dal', 'Other', 'Groceries', 14, [buy('2025-11-28', 180, '1 kg', 'Lulu')]),
  item('Tea', 'Other', 'Groceries', 25.5, [buy('2025-11-20', 280, '500 g', 'Lulu')]),
  item('Atta', 'Other', 'Groceries', 21, [buy('2025-11-28', 320, '5 kg', 'Lulu')]),
  item('Basmati rice', 'Other', 'Groceries', 45, [buy('2025-11-15', 650, '5 kg', 'Lulu')]),
  item('Body deo', 'Deo', 'Smell good', 34, [buy('2025-11-10', 299, '', 'Nykaa')]),
  item('Oud perfume', 'Perfume', 'Smell good', 140, [buy('2025-09-02', 3200, '100 ml', 'Mall store')]),
  item('Roll-on', 'Deo', 'Smell good', 112, [buy('2025-10-18', 249, '', 'Nykaa')]),
  item('Gym deo', 'Deo', 'Smell good', 104, [buy('2025-11-25', 199, '', 'Nykaa')]),
  item('Agarbatti', 'Pooja', 'Pooja kit', 22, [buy('2025-11-20', 120, '', 'Pooja store, Karama')], true),
  item('Kesar', 'Pooja', 'Pooja kit', 82, [buy('2025-10-02', 450, '1 g', 'Pooja store, Karama'), buy('2025-06-28', 420, '1 g', 'Pooja store, Karama'), buy('2025-03-03', 400, '1 g', 'Online')]),
  item('Ghee for diya', 'Pooja', 'Pooja kit', 68, [buy('2025-11-01', 650, '1 L', 'Pooja store, Karama')]),
  item('Sindoor', 'Pooja', 'Pooja kit', 237, [buy('2025-08-14', 60, '', 'Pooja store, Karama')]),
];

/** Step 2: drop the v1 sample items and the painted grocery trip when nobody touched them. */
export function dropV1Seed(old: { items?: V1Supply[]; trips?: { store: string; items: number }[] }) {
  return {
    ...old,
    items: dropShifted(old.items ?? [], V1_SEED, ['id', 'autoId', 'remindId']),
    trips: (old.trips ?? []).filter((t) => !(t.store === 'Lulu' && t.items === 18)),
  };
}

const minor = (n: unknown) => (typeof n === 'number' && n > 0 ? { minor: Math.round(n * 100), currency: 'INR' } : undefined);

/** v2 (items hold their buys, prices in rupees) to v3 (items and purchases as records, `Money`). */
export function migrateV3(old: { items?: V1Supply[] }, at: number) {
  const items: Record<string, unknown>[] = [];
  const purchases: Record<string, unknown>[] = [];
  for (const s of old.items ?? []) {
    const kind = s.kind === 'Other' ? 'Groceries' : s.kind;
    items.push({
      id: s.id, createdAt: at, updatedAt: at, deletedAt: null, name: s.name, kind,
      seg: kind === 'Pooja' ? 'Pooja kit' : kind === 'Perfume' || kind === 'Deo' ? 'Smell good' : 'Groceries',
      lastsDays: Math.max(1, Math.round(s.lastsDays || 30)), lastsManual: false, remindAt: s.remindAt ?? 25, reminder: !!s.reminder,
    });
    // A sample item the user renamed keeps going, without the sample buys it was born with.
    // Kind and pace must match the sample too, so a user item that happens to share a buy keeps it.
    const buys = sampleChildren(s.buys, V1_SEED.filter((x) => x.kind === s.kind && x.lastsDays === s.lastsDays).map((x) => x.buys)) ? [] : (s.buys ?? []);
    buys.forEach((b, i) => {
      purchases.push({
        id: b.id || `${s.id}:buy:${i}`, createdAt: at, updatedAt: at, deletedAt: null, supplyId: s.id, date: b.date,
        ...(minor(b.price) ? { price: minor(b.price) } : {}), ...(b.size ? { size: b.size } : {}), ...(b.store ? { store: b.store } : {}),
      });
    });
  }
  return { items, purchases };
}
