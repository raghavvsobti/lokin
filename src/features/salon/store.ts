import { isPlain, type Raw } from '@/lib/deep';
import { newId } from '@/lib/id';
import type { Money } from '@/lib/format';
import type { MediaRef } from '@/lib/media';
import { create, touch, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted } from '@/lib/store';
import { addDays, dayKey, now, type Day, type Min, type Ms } from '@/lib/time';

export const SERVICES = ['Haircut', 'Fade', 'Beard trim', 'Shave', 'Head massage', 'Facial', 'Hair colour', 'Eyebrows', 'Manicure'] as const;
/** A visit with one of these starts the haircut countdown. A manicure does not (GLOW Salon R2). */
export const CUT_SERVICES = ['Haircut', 'Fade', 'Hair colour'] as const;
export const RATINGS = ['Fire', 'Good', 'Okay', 'Meh'] as const;
export type Rating = (typeof RATINGS)[number];
export type PhotoSlot = 'before' | 'after' | 'ref';

export type Visit = BaseRecord & {
  date: Day;
  services: string[];
  /** How to ask for it again. */
  exactText: string;
  place: string;
  barber: string;
  price: Money | null;
  tipped: boolean;
  rating: Rating | null;
  products: string;
  /** Weeks until the next visit, 1 to 26. */
  repeatWeeks: number;
  photos: Record<PhotoSlot, MediaRef | null>;
};

export type SalonData = { visits: Visit[]; reminderOn: boolean; reminderTime: Min };

export type VisitDraft = Omit<Visit, keyof BaseRecord>;

export type SalonActions = {
  save: (v: VisitDraft & { id?: string }) => Visit;
  remove: (id: string) => void;
  restore: (id: string) => void;
  setPhoto: (id: string, slot: PhotoSlot, ref: MediaRef | null) => void;
  setReminder: (on: boolean) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    salon: SalonData;
  }
}

export const blankVisit = (today: Day = dayKey()): VisitDraft => ({
  date: today, services: [], exactText: '', place: '', barber: '', price: null, tipped: false, rating: null, products: '', repeatWeeks: 4,
  photos: { before: null, after: null, ref: null },
});

/** A fresh install: no visits, reminder off at 9 am. */
export const empty = (): SalonData => ({ visits: [], reminderOn: false, reminderTime: 540 });

/** Three sample visits from the Salon artboards, 22, 50 and 79 days back (a 4 week habit). */
export const seed = (at: Ms): SalonData => {
  const today = dayKey(at);
  const inr = (n: number): Money => ({ minor: n * 100, currency: 'INR' });
  const row = (slug: string, ago: number, p: Partial<VisitDraft>): Visit => ({ ...create<Visit>({ ...blankVisit(addDays(today, -ago)), ...p }, at), id: `seed:salon:${slug}` });
  return {
    ...empty(),
    visits: [
      row('v1', 22, { services: ['Fade', 'Beard trim', 'Eyebrows'], exactText: 'Low skin fade, No. 2 above. Scissor top, 2 inches, pushed back. Beard at 3 mm, sharp line.', place: 'Kut Kings', barber: 'Imran', price: inr(650), tipped: true, rating: 'Fire', products: 'Matte clay' }),
      row('v2', 50, { services: ['Fade', 'Head massage'], exactText: 'Low skin fade, No. 2 above. Scissor top, pushed back.', place: 'Kut Kings', barber: 'Imran', price: inr(700), tipped: true, rating: 'Good' }),
      row('v3', 79, { services: ['Haircut', 'Facial'], exactText: 'Scissor cut all over, 1 inch off. Natural neckline.', place: 'Glow Studio', price: inr(1800), rating: 'Okay', products: 'Sea salt spray' }),
    ],
  };
};

/* ---------- v1 -> v2 ---------- */

const v1Visit = (id: string, date: string, services: string[], exact: string, place: string, barber: string, price: number, withTip: boolean, rating: string, products: string, art: string) =>
  ({ id, date, services, exact, place, barber, price, withTip, rating, products, every: 4, photos: { before: null, after: null, ref: null }, art });
const v1Seed = (): Raw => ({
  visits: [
    v1Visit('v1', '2026-11-17', ['Fade', 'Beard trim', 'Eyebrows'], 'Low skin fade, No. 2 above. Scissor top, 2 inches, pushed back. Beard at 3 mm, sharp line.', 'Kut Kings', 'Imran', 650, true, 'Fire', 'Matte clay', 'fade'),
    v1Visit('v2', '2026-10-20', ['Fade', 'Head massage'], 'Low skin fade, No. 2 above. Scissor top, pushed back.', 'Kut Kings', 'Imran', 700, true, 'Good', '', 'fade'),
    v1Visit('v3', '2026-09-22', ['Haircut', 'Facial'], 'Scissor cut all over, 1 inch off. Natural neckline.', 'Glow Studio', '', 1800, false, 'Okay', 'Sea salt spray', 'long'),
  ],
});

/** v1 to v2: untouched samples go, rupees become minor units, a cache photo path is not kept. */
export const migrate2 = (old: Raw, ctx: Parameters<ReturnType<typeof dropSeedStep>>[1]): Raw => {
  const kept = dropSeedStep(v1Seed as () => Raw, (() => ({ visits: [] })) as () => Raw)(old, ctx);
  const at = ctx.now;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const visits = (Array.isArray(kept.visits) ? kept.visits.filter(isPlain) : []).map((v): Visit => ({
    id: typeof v.id === 'string' ? v.id : newId(), createdAt: at, updatedAt: at, deletedAt: null,
    date: str(v.date), services: Array.isArray(v.services) ? v.services.filter((s): s is string => typeof s === 'string') : [],
    exactText: str(v.exact), place: str(v.place), barber: str(v.barber),
    price: typeof v.price === 'number' ? { minor: Math.round(v.price * 100), currency: 'INR' } : null,
    tipped: v.withTip === true, rating: (RATINGS as readonly string[]).includes(str(v.rating)) ? (v.rating as Rating) : null,
    products: str(v.products), repeatWeeks: typeof v.every === 'number' ? Math.max(1, Math.min(26, v.every)) : 4,
    photos: { before: null, after: null, ref: null },
  }));
  return { visits, reminderOn: false, reminderTime: 540 } as unknown as Raw;
};

export const useSalon = persisted('salon', {
  version: 2,
  empty,
  seed,
  migrations: { 2: migrate2 },
  media: (d) => d.visits.flatMap((v) => Object.values(v.photos).filter((p): p is MediaRef => p !== null)),
  actions: (set, get): SalonActions => ({
    save: (draft) => {
      const found = draft.id ? get().visits.find((v) => v.id === draft.id) : undefined;
      const { id: _id, ...fields } = draft;
      const rec = found ? touch(found, fields) : create<Visit>(fields);
      set((s) => ({ visits: found ? s.visits.map((v) => (v.id === rec.id ? rec : v)) : [...s.visits, rec] }));
      return rec;
    },
    remove: (id) => set((s) => ({ visits: s.visits.map((v) => (v.id === id ? { ...v, deletedAt: now(), updatedAt: now() } : v)) })),
    restore: (id) => set((s) => ({ visits: s.visits.map((v) => (v.id === id ? { ...v, deletedAt: null, updatedAt: now() } : v)) })),
    setPhoto: (id, slot, ref) => set((s) => ({ visits: s.visits.map((v) => (v.id === id ? touch(v, { photos: { ...v.photos, [slot]: ref } }) : v)) })),
    setReminder: (reminderOn) => set({ reminderOn }),
  }),
});
