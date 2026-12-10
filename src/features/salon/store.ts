import { addDays, dayKey, daysBetween, fromKey } from '@/features/glow/dates';
import { dropSeedStep, persisted, uid } from '@/lib/store';
import { TINT } from '@/theme';

export const SERVICES = ['Haircut', 'Fade', 'Beard trim', 'Shave', 'Head massage', 'Facial', 'Hair colour', 'Eyebrows', 'Manicure'] as const;

export type Visit = {
  id: string;
  /** 'YYYY-MM-DD' */
  date: string;
  services: string[];
  /** How to ask for it again. */
  exact: string;
  place: string;
  barber: string;
  price: number | null;
  withTip: boolean;
  rating: string;
  products: string;
  /** Weeks until the next visit. */
  every: number;
  photos: { before: string | null; after: string | null; ref: string | null };
  /** Drawing shown when there is no photo: short fade or longer hair. */
  art: 'fade' | 'long';
};

type SalonData = { visits: Visit[] };
type SalonActions = {
  save: (v: Visit) => void;
  setPhoto: (id: string, k: keyof Visit['photos'], uri: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    salon: SalonData;
  }
}

export const RATINGS = ['Fire', 'Good', 'Okay', 'Meh'] as const;

const seedVisits = (): Visit[] => [
  { id: 'v1', date: '2026-11-17', services: ['Fade', 'Beard trim', 'Eyebrows'], exact: 'Low skin fade, No. 2 above. Scissor top, 2 inches, pushed back. Beard at 3 mm, sharp line.', place: 'Kut Kings', barber: 'Imran', price: 650, withTip: true, rating: 'Fire', products: 'Matte clay', every: 4, photos: { before: null, after: null, ref: null }, art: 'fade' },
  { id: 'v2', date: '2026-10-20', services: ['Fade', 'Head massage'], exact: 'Low skin fade, No. 2 above. Scissor top, pushed back.', place: 'Kut Kings', barber: 'Imran', price: 700, withTip: true, rating: 'Good', products: '', every: 4, photos: { before: null, after: null, ref: null }, art: 'fade' },
  { id: 'v3', date: '2026-09-22', services: ['Haircut', 'Facial'], exact: 'Scissor cut all over, 1 inch off. Natural neckline.', place: 'Glow Studio', barber: '', price: 1800, withTip: false, rating: 'Okay', products: 'Sea salt spray', every: 4, photos: { before: null, after: null, ref: null }, art: 'long' },
];

/** A fresh install: no visits. */
export const empty = (): SalonData => ({ visits: [] });

/** Three sample visits from the Salon artboards. */
export const seed = (): SalonData => ({ visits: seedVisits() });

export const useSalon = persisted('salon', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): SalonActions => ({
    save: (v) => set((s) => {
      const list = s.visits.some((x) => x.id === v.id) ? s.visits.map((x) => (x.id === v.id ? v : x)) : [...s.visits, v];
      return { visits: list.sort((a, b) => b.date.localeCompare(a.date)) };
    }),
    setPhoto: (id, k, uri) => set((s) => ({ visits: s.visits.map((v) => (v.id === id ? { ...v, photos: { ...v.photos, [k]: uri } } : v)) })),
  }),
});

export const newVisit = (from?: Visit): Visit => ({
  id: uid(), date: dayKey(), services: from?.services ?? ['Fade', 'Beard trim'], exact: from?.exact ?? '', place: from?.place ?? '', barber: from?.barber ?? '',
  price: from?.price ?? null, withTip: false, rating: '', products: from?.products ?? '', every: from?.every ?? 4, photos: { before: null, after: null, ref: null }, art: from?.art ?? 'fade',
});

/** 'Fade, beard trim' */
export const servicesText = (v: Visit) => v.services.map((x, i) => (i ? x.toLowerCase() : x)).join(', ');
/** 'Imran, Kut Kings' */
export const whoText = (v: Visit) => [v.barber, v.place].filter(Boolean).join(', ');

/** Days until the next visit (negative when overdue) and days since the last. */
export function nextVisit(visits: Visit[]) {
  const last = visits[0];
  if (!last) return null;
  const d = fromKey(last.date);
  return { last, since: daysBetween(d, new Date()), inDays: daysBetween(new Date(), addDays(d, last.every * 7)) };
}

/** Most frequent non-empty value. */
export function mostOf(values: string[]) {
  const n = new Map<string, number>();
  values.filter(Boolean).forEach((v) => n.set(v, (n.get(v) ?? 0) + 1));
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

export const visitTint = (i: number) => [TINT[0], TINT[1], TINT[2]][i % 3];

const BODY = '<path d="M38 120c0-18 10-26 22-26s22 8 22 26z" fill="#34435a"/><rect x="52" y="78" width="16" height="18" fill="#c58c63"/><ellipse cx="60" cy="56" rx="28" ry="32" fill="#d9a07a"/>';
const SMILE = '<path d="M46 86c8 6 20 6 28 0" stroke="#2a2320" stroke-width="5" fill="none" stroke-linecap="round"/>';
export const HEAD = {
  fade: `${BODY}<path d="M30 46c-2-22 12-32 30-32s32 10 30 32c-4-8-12-12-30-12s-26 4-30 12z" fill="#2a2320"/><path d="M30 46c0 6 1 10 2 12M90 46c0 6-1 10-2 12" stroke="#6b5a52" stroke-width="3"/>${SMILE}`,
  long: `${BODY}<path d="M26 52c-4-30 14-42 34-42s38 12 34 42c-2-10-8-18-16-20-10 6-26 6-36 0-8 2-14 10-16 20z" fill="#2a2320"/>${SMILE}`,
};

/** Text for "Copy for next visit". */
export const copyText = (v: Visit) =>
  [`Same as last time, please: ${v.exact || servicesText(v)}`, `Services: ${v.services.join(', ')}.`, v.products ? `Products: ${v.products}.` : '', whoText(v) ? `Last done by ${whoText(v)}.` : '']
    .filter(Boolean).join('\n');
