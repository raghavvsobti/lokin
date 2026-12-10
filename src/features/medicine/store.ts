import { isPlain, type Raw } from '@/lib/deep';
import { newId } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create, touch, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted } from '@/lib/store';
import { addDays, dayKey, daysInMonth, now, parseClock, type Day, type Min, type Ms } from '@/lib/time';

export type Food = 'Either' | 'With food' | 'Empty stomach';
export const FOODS: Food[] = ['Either', 'With food', 'Empty stomach'];
/** Only these two symptoms ever match a medicine (GLOW Sick R6). */
export type MedSymptom = 'Fever' | 'Acidity';
export const UNITS = ['tablets', 'capsules', 'sachets', 'ml', 'drops', 'patches', 'other'] as const;

/**
 * One medicine, copied from its label or prescription. The app never fills in, suggests or works
 * out a dose (HS-1): dose, gap and daily maximum are the user's own entries.
 */
export type Med = BaseRecord & {
  name: string;
  /** 'Fever and pain' */
  purpose: string;
  symptoms: MedSymptom[];
  /** Lower case, as printed on the label. */
  ingredients: string[];
  dose: string;
  gapHours: number | null;
  /** Legacy v1 free text. */
  gapText: string;
  maxDoses: number | null;
  maxDayText: string;
  food: Food;
  warnings: string;
  expiry: Day | null;
  expiryPrecision: 'month' | 'day';
  stock: number | null;
  unit: string;
  lowMark: number;
  prescribed: boolean;
  course: { startsOn: Day; endsOn: Day } | null;
  /** When you take it, e.g. 'After dinner'. */
  when: string;
  remindTimes: Min[];
  labelPhoto: MediaRef | null;
};

/** One dose the user logged. Undo is a tombstone. The name stays after the medicine is deleted. */
export type DoseLog = BaseRecord & { medId: string; medName: string; at: Ms };

export type MedicineData = { meds: Med[]; doses: DoseLog[] };

export type MedDraft = Omit<Med, keyof BaseRecord>;

export type MedicineActions = {
  save: (m: MedDraft & { id?: string }) => Med;
  remove: (id: string) => void;
  restore: (id: string) => void;
  /** Log one dose now (or at `at`). Never touches stock. */
  logDose: (medId: string, at?: Ms) => DoseLog | null;
  /** Take back a dose (soft delete). */
  undoDose: (doseId: string) => void;
  restoreDose: (doseId: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    medicine: MedicineData;
  }
}

/** A blank medicine. No dose, gap or maximum is ever filled in (HS-1). */
export const blankMed = (): MedDraft => ({
  name: '', purpose: '', symptoms: [], ingredients: [], dose: '', gapHours: null, gapText: '', maxDoses: null, maxDayText: '',
  food: 'Either', warnings: '', expiry: null, expiryPrecision: 'month', stock: null, unit: 'tablets', lowMark: 3,
  prescribed: false, course: null, when: '', remindTimes: [], labelPhoto: null,
});

/** A fresh install: an empty cabinet. */
export const empty = (): MedicineData => ({ meds: [], doses: [] });

/** The last day of a month as a Day. */
export const monthEnd = (y: number, m: number): Day => `${y}-${String(m).padStart(2, '0')}-${String(daysInMonth(y, m)).padStart(2, '0')}`;

/** Sample medicines from the Medicine artboards. The dose fields stay blank on purpose (HS-1). */
export const seed = (at: Ms): MedicineData => {
  const today = dayKey(at);
  const row = (slug: string, p: Partial<MedDraft>): Med => ({ ...create<Med>({ ...blankMed(), ...p }, at), id: `seed:medicine:${slug}` });
  return {
    meds: [
      row('vitd', { name: 'Vitamin D', purpose: 'Vitamin D', prescribed: false, when: 'After dinner', expiry: '2027-05-31', stock: 8, unit: 'capsules', remindTimes: [1290] }),
      row('antacid', { name: 'Antacid', purpose: 'Acidity', symptoms: ['Acidity'], expiry: addDays(today, 12), expiryPrecision: 'day', stock: 4 }),
      row('para', { name: 'Paracetamol', purpose: 'Fever and pain', symptoms: ['Fever'], ingredients: ['paracetamol'], expiry: '2027-08-31', stock: 10 }),
      row('ors', { name: 'ORS sachets', purpose: 'Dehydration', expiry: '2028-01-31', stock: 6, unit: 'sachets' }),
    ],
    doses: [],
  };
};

/* ---------- v1 -> v2 ---------- */

const v1Empty = (): Raw => ({ meds: [] });
const v1Seed = (): Raw => {
  const base = { dose: '', gap: '', maxDay: '', food: 'Either', expiry: '', left: null as number | null, unit: 'tablets', prescribed: false, when: '', remind: '', notifId: null, taken: [] as number[], label: null };
  return {
    meds: [
      { ...base, id: 'vitd', name: 'Vitamin D', purpose: 'Vitamin D', prescribed: true, when: 'After dinner', expiry: '2027-05-31', left: 8, unit: 'capsules', remind: '9:30 pm' },
      { ...base, id: 'antacid', name: 'Antacid', purpose: 'Acidity', expiry: '', left: 4 },
      { ...base, id: 'para', name: 'Paracetamol', purpose: 'Fever and pain', expiry: '2027-08-31', left: 10 },
      { ...base, id: 'ors', name: 'ORS sachets', purpose: 'Dehydration', expiry: '2028-01-31', left: 6, unit: 'sachets' },
    ],
  };
};

const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** v1 to v2: sample medicines the user never changed go, `taken[]` becomes `DoseLog` rows (GLOW MedAdd R12). */
export const migrate2 = (old: Raw, ctx: Parameters<ReturnType<typeof dropSeedStep>>[1]): Raw => {
  // The v1 Antacid expiry was twelve days after install, so match it on everything else.
  const kept = dropSeedStep(v1Seed as () => Raw, v1Empty as () => Raw, ['expiry'])(old, ctx);
  const at = ctx.now;
  const meds: Med[] = [];
  const doses: DoseLog[] = [];
  for (const m of Array.isArray(kept.meds) ? kept.meds.filter(isPlain) : []) {
    const id = typeof m.id === 'string' ? m.id : newId();
    const remind = text(m.remind).trim() ? parseClock(text(m.remind)) : null;
    const exp = /^\d{4}-\d{2}-\d{2}$/.test(text(m.expiry)) ? text(m.expiry) : null;
    meds.push({
      ...blankMed(), id, createdAt: at, updatedAt: at, deletedAt: null,
      name: text(m.name), purpose: text(m.purpose), dose: text(m.dose), gapText: text(m.gap), maxDayText: text(m.maxDay),
      food: (FOODS as string[]).includes(text(m.food)) ? (m.food as Food) : 'Either',
      expiry: exp, expiryPrecision: exp && exp === monthEnd(+exp.slice(0, 4), +exp.slice(5, 7)) ? 'month' : 'day',
      stock: num(m.left), unit: text(m.unit) || 'tablets', prescribed: m.prescribed === true, when: text(m.when),
      remindTimes: remind === null ? [] : [remind], labelPhoto: null,
    });
    for (const t of Array.isArray(m.taken) ? m.taken : []) {
      if (typeof t === 'number') doses.push({ id: newId(), createdAt: t, updatedAt: t, deletedAt: null, medId: id, medName: text(m.name), at: t });
    }
  }
  return { meds, doses } as unknown as Raw;
};

export const useMedicine = persisted('medicine', {
  version: 2,
  empty,
  seed,
  migrations: { 2: migrate2 },
  media: (d) => d.meds.flatMap((m) => (m.labelPhoto ? [m.labelPhoto] : [])),
  actions: (set, get): MedicineActions => ({
    save: (draft) => {
      const at = now();
      const found = draft.id ? get().meds.find((m) => m.id === draft.id) : undefined;
      const { id: _id, ...fields } = draft;
      const rec = found ? touch(found, fields, at) : create<Med>(fields, at);
      set((s) => ({ meds: found ? s.meds.map((m) => (m.id === rec.id ? rec : m)) : [...s.meds, rec] }));
      return rec;
    },
    remove: (id) => set((s) => ({ meds: s.meds.map((m) => (m.id === id ? { ...m, deletedAt: now(), updatedAt: now() } : m)) })),
    restore: (id) => set((s) => ({ meds: s.meds.map((m) => (m.id === id ? { ...m, deletedAt: null, updatedAt: now() } : m)) })),
    logDose: (medId, at = now()) => {
      const med = get().meds.find((m) => m.id === medId && m.deletedAt === null);
      if (!med) return null;
      const rec = create<DoseLog>({ medId, medName: med.name, at }, at);
      set((s) => ({ doses: [...s.doses, rec] }));
      return rec;
    },
    undoDose: (doseId) => set((s) => ({ doses: s.doses.map((d) => (d.id === doseId ? { ...d, deletedAt: now(), updatedAt: now() } : d)) })),
    restoreDose: (doseId) => set((s) => ({ doses: s.doses.map((d) => (d.id === doseId ? { ...d, deletedAt: null, updatedAt: now() } : d)) })),
  }),
});
