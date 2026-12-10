import { addDays, clock, dayKey, daysBetween, fromKey, monYear } from '@/features/glow/dates';
import { dropSeedStep, persisted, uid } from '@/lib/store';

export type Food = 'Either' | 'With food' | 'Empty stomach';
export const FOODS: Food[] = ['Either', 'With food', 'Empty stomach'];

/**
 * One medicine, copied from its label or prescription. The app never fills in
 * or works out a dose: dose, gap and daily maximum are the user's own text.
 */
export type Med = {
  id: string;
  name: string;
  /** 'Fever and pain' */
  purpose: string;
  dose: string;
  gap: string;
  maxDay: string;
  food: Food;
  /** 'YYYY-MM-DD' or '' when unknown. */
  expiry: string;
  left: number | null;
  unit: string;
  /** Prescription only: shown in suggestions only while prescribed. */
  prescribed: boolean;
  /** When you take it, e.g. 'After dinner'. */
  when: string;
  /** Daily reminder time, e.g. '9:30 pm', or ''. */
  remind: string;
  notifId: string | null;
  /** Times a dose was logged (ms). */
  taken: number[];
  /** Photo of the label. */
  label: string | null;
};

type MedicineData = { meds: Med[] };
type MedicineActions = {
  save: (m: Med) => void;
  remove: (id: string) => void;
  /** Log a dose today, or undo today's dose. Stock follows. */
  toggleTaken: (id: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    medicine: MedicineData;
  }
}

const blank: Omit<Med, 'id' | 'name' | 'purpose'> = { dose: '', gap: '', maxDay: '', food: 'Either', expiry: '', left: null, unit: 'tablets', prescribed: false, when: '', remind: '', notifId: null, taken: [], label: null };

export const newMed = (): Med => ({ ...blank, id: uid(), name: '', purpose: '' });

const seedMeds = (): Med[] => [
  { ...blank, id: 'vitd', name: 'Vitamin D', purpose: 'Vitamin D', prescribed: true, when: 'After dinner', expiry: '2027-05-31', left: 8, unit: 'capsules', remind: '9:30 pm' },
  { ...blank, id: 'antacid', name: 'Antacid', purpose: 'Acidity', expiry: dayKey(addDays(new Date(), 12)), left: 4 },
  { ...blank, id: 'para', name: 'Paracetamol', purpose: 'Fever and pain', expiry: '2027-08-31', left: 10 },
  { ...blank, id: 'ors', name: 'ORS sachets', purpose: 'Dehydration', expiry: '2028-01-31', left: 6, unit: 'sachets' },
];

/** A fresh install: an empty cabinet. */
export const empty = (): MedicineData => ({ meds: [] });

/** Sample medicines from the Medicine artboards. */
export const seed = (): MedicineData => ({ meds: seedMeds() });

export const useMedicine = persisted('medicine', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): MedicineActions => ({
    save: (m) => set((s) => ({ meds: s.meds.some((x) => x.id === m.id) ? s.meds.map((x) => (x.id === m.id ? m : x)) : [...s.meds, m] })),
    remove: (id) => set((s) => ({ meds: s.meds.filter((m) => m.id !== id) })),
    toggleTaken: (id) => set((s) => ({
      meds: s.meds.map((m) => {
        if (m.id !== id) return m;
        const today = dayKey();
        const was = m.taken.filter((t) => dayKey(new Date(t)) === today).length;
        if (was) return { ...m, taken: m.taken.filter((t) => dayKey(new Date(t)) !== today), left: m.left == null ? null : m.left + was };
        return { ...m, taken: [...m.taken.slice(-60), Date.now()], left: m.left == null ? null : Math.max(0, m.left - 1) };
      }),
    })),
  }),
});

/* ---------- derived ---------- */

/** Days until expiry (negative when expired), or null. */
export const daysLeft = (m: Med) => (m.expiry ? daysBetween(new Date(), fromKey(m.expiry)) : null);
export const expired = (m: Med) => { const d = daysLeft(m); return d != null && d < 0; };
/** Expired or expiring within 30 days. */
export const soon = (m: Med) => { const d = daysLeft(m); return d != null && d <= 30; };
export const expiryText = (m: Med) => (m.expiry ? monYear(fromKey(m.expiry)) : 'No date');
export const takenToday = (m: Med) => m.taken.some((t) => dayKey(new Date(t)) === dayKey());
export const lastDoseToday = (m: Med) => {
  const t = m.taken.filter((x) => dayKey(new Date(x)) === dayKey()).pop();
  return t ? clock(new Date(t)) : null;
};
/** Medicines you take on a schedule (they get a Take button). */
export const scheduled = (m: Med) => !!(m.remind || m.when);

/** Symptoms on the Sick screen, matched against each medicine's purpose. */
export const SYMPTOM_WORDS: Record<string, string[]> = {
  Fever: ['fever', 'pain', 'headache'],
  Acidity: ['acid', 'heartburn', 'gas'],
};

/**
 * Cabinet medicines that match a symptom. Hides expired stock and
 * prescription medicines (no active prescription is tracked here), as SCOPE asks.
 */
export function matches(meds: Med[], symptom: string) {
  const words = SYMPTOM_WORDS[symptom] ?? [];
  if (!words.length) return [];
  return meds.filter((m) => !expired(m) && !m.prescribed && (m.left == null || m.left > 0) && words.some((w) => m.purpose.toLowerCase().includes(w)));
}
