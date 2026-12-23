import { isPlain, type Raw } from '@/lib/deep';
import { newId } from '@/lib/id';
import { create, touch, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted, type Full } from '@/lib/store';
import { addDays, atMin, dayKey, now, type Day, type Ms } from '@/lib/time';

import { slotNow } from './meals';

export { slotNow };

/** Where a meal was eaten. */
export type MealPlace = 'Eating in' | 'Eating out' | 'Other';
export const MEAL_PLACES: MealPlace[] = ['Eating in', 'Eating out', 'Other'];
export type MealSlot = 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner';

/** One meal of one day. Written only when the user types food or taps a place. */
export type Meal = BaseRecord & { day: Day; slot: MealSlot; place: MealPlace; food: string };

export type Symptom = 'Fever' | 'Acidity' | 'Other';

/** One spell of feeling unwell. Doses link by time between `startedAt` and `endedAt`. */
export type Illness = BaseRecord & { symptom: Symptom; startedAt: Ms; endedAt: Ms | null; worse: boolean; note: string };

export type Contact = { name: string; phone: string };
export type ContactKey = 'first' | 'second' | 'doctor';

/** The one emergency card. Lives on the phone only (HS-10). */
export type EmergencyCard = BaseRecord & {
  blood: string;
  allergies: string[];
  conditions: string[];
  otherMeds: string;
  contacts: Record<ContactKey, Contact>;
  numberOverride: string | null;
  region: string | null;
};

/** Health Connect nights (P3). Nothing writes this in P1. */
/** How the night felt, asked on waking. */
export type SleepFeel = 'Rough' | 'Okay' | 'Great';
export type BodyDay = BaseRecord & { day: Day; sleepMin: number | null; steps: number | null; source: 'health-connect' | 'manual'; fetchedAt: Ms; sleepFeel?: SleepFeel | null };

export type GlowData = {
  meals: Meal[]; illnesses: Illness[]; card: EmergencyCard; body: BodyDay[];
  /** Steps and sleep from Health Connect. Off until you connect it. `at` is the last sync. */
  health?: { on: boolean; at: Ms | null };
};

export type GlowActions = {
  /** `day` defaults to the day the meal card is showing (last night's Dinner before 5 am). */
  setMeal: (slot: MealSlot, p: Partial<Pick<Meal, 'place' | 'food'>>, day?: Day) => void;
  startIllness: (symptom: Symptom) => Illness;
  updateIllness: (id: string, p: Partial<Pick<Illness, 'symptom' | 'worse' | 'note' | 'endedAt' | 'startedAt'>>) => void;
  endIllness: (id: string) => void;
  removeIllness: (id: string) => void;
  restoreIllness: (id: string) => void;
  saveCard: (p: Partial<Omit<EmergencyCard, keyof BaseRecord>>) => void;
  /** Log the sleep that ended on the morning of `day`, by hand. Replaces that night. Null clears it. */
  logSleep: (day: Day, min: number | null, feel?: SleepFeel | null) => void;
  /** Health Connect on or off. */
  setHealth: (on: boolean) => void;
  /** Write what Health Connect returned. A night you logged by hand keeps your number. */
  syncHealth: (days: readonly { day: Day; steps: number | null; sleepMin: number | null }[]) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    glow: GlowData;
  }
}

const blankCard = (): EmergencyCard => ({
  id: 'card', createdAt: 0, updatedAt: 0, deletedAt: null,
  blood: '', allergies: [], conditions: [], otherMeds: '',
  contacts: { first: { name: '', phone: '' }, second: { name: '', phone: '' }, doctor: { name: '', phone: '' } },
  numberOverride: null, region: null,
});

/** A fresh install: no meals, no illness, an empty card. */
export const empty = (): Full<GlowData> => ({ meals: [], illnesses: [], card: blankCard(), body: [], health: { on: false, at: null } });

/** Artboard sample: a lunch today and two past illnesses. No sleep or steps (D31). */
export const seed = (at: Ms): GlowData => {
  const today = dayKey(at);
  const t = (d: Day, h: number) => atMin(d, h * 60);
  return {
    meals: [{ id: 'seed:glow:lunch', createdAt: at, updatedAt: at, deletedAt: null, day: today, slot: 'Lunch', place: 'Eating in', food: 'Dal, rice, bhindi, curd' }],
    illnesses: [
      { id: 'seed:glow:cold', createdAt: at, updatedAt: at, deletedAt: null, symptom: 'Other', startedAt: t(addDays(today, -58), 9), endedAt: t(addDays(today, -55), 18), worse: false, note: 'Rest and steam helped' },
      { id: 'seed:glow:fever', createdAt: at, updatedAt: at, deletedAt: null, symptom: 'Fever', startedAt: t(addDays(today, -155), 9), endedAt: t(addDays(today, -153), 18), worse: false, note: 'Saw Dr Mehta' },
    ],
    card: blankCard(),
    body: [],
    health: { on: false, at: null },
  };
};

/* ---------- v1 -> v2 ---------- */

type V1Card = Partial<Record<'blood' | 'allergies' | 'conditions' | 'first' | 'second' | 'doctor', string>>;

const v1Seed = (): Raw => ({
  meals: [{ day: dayKey(), slot: 'Lunch', place: 'Eating in', food: 'Dal, rice, bhindi, curd' }],
  sick: [
    { id: 'cold', what: 'Cold', start: '2026-10-12', end: '2026-10-15', note: 'Rest and steam helped' },
    { id: 'fever', what: 'Fever', start: '2026-07-08', end: '2026-07-10', note: 'Saw Dr Mehta' },
  ],
  card: { blood: '', allergies: '', conditions: '', first: '', second: '', doctor: '' },
  body: [],
});
const v1Empty = (): Raw => ({ meals: [], sick: [], card: { blood: '', allergies: '', conditions: '', first: '', second: '', doctor: '' }, body: [] });

const list = (s: string | undefined): string[] => (s ?? '').split(/[,\n;]/).map((x) => x.trim()).filter(Boolean);

/** 'Mum, +91 98450 12345' -> name and phone. A value with no digits is all name. */
export function splitContact(v: string | undefined): Contact {
  const text = (v ?? '').trim();
  const m = /^(.*?)[,\s]*(\+?\d[\d\s-]{5,})$/.exec(text);
  return m ? { name: m[1].trim(), phone: m[2].replace(/[\s-]/g, '') } : { name: text, phone: '' };
}

/** The v1 to v2 step: drops untouched sample rows, adds record fields, parses the card. */
export const migrate2 = (old: Raw, ctx: Parameters<ReturnType<typeof dropSeedStep>>[1]): Raw => {
  const kept = dropSeedStep(v1Seed as () => Raw, v1Empty as () => Raw, ['id', 'day'])(old, ctx);
  const at = ctx.now;
  const rows = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isPlain) : []);
  const meals = rows(kept.meals).map((m) => ({
    id: typeof m.id === 'string' ? m.id : newId(), createdAt: at, updatedAt: at, deletedAt: null,
    day: String(m.day), slot: m.slot, place: m.place ?? 'Eating in', food: String(m.food ?? ''),
  }));
  const illnesses = rows(kept.sick).map((s) => {
    const what = String(s.what ?? '');
    return {
      id: typeof s.id === 'string' ? s.id : newId(), createdAt: at, updatedAt: at, deletedAt: null,
      symptom: what === 'Fever' || what === 'Acidity' ? what : 'Other',
      startedAt: atMin(String(s.start), 9 * 60), endedAt: s.end ? atMin(String(s.end), 18 * 60) : null,
      worse: false, note: [what !== 'Fever' && what !== 'Acidity' && what ? what : '', String(s.note ?? '')].filter(Boolean).join('. '),
    };
  });
  const c = (isPlain(kept.card) ? kept.card : {}) as V1Card;
  // A card the user never filled stays the blank card: nothing is made up from absent data.
  const filled = (['blood', 'allergies', 'conditions', 'first', 'second', 'doctor'] as const).some((k) => typeof c[k] === 'string' && c[k].trim() !== '');
  const card: EmergencyCard = !filled ? blankCard() : {
    ...blankCard(), createdAt: at, updatedAt: at, blood: c.blood ?? '', allergies: list(c.allergies), conditions: list(c.conditions),
    contacts: { first: splitContact(c.first), second: splitContact(c.second), doctor: splitContact(c.doctor) },
  };
  return { meals, illnesses, card, body: [] } as unknown as Raw;
};

export const useGlow = persisted('glow', {
  version: 2,
  empty,
  seed,
  migrations: { 2: migrate2 },
  sync: 'records',
  actions: (set, get): GlowActions => ({
    setMeal: (slot, p, onDay) => set((s) => {
      const at = now();
      const day = onDay ?? (slotNow(at).slot === slot ? slotNow(at).day : dayKey(at));
      const has = s.meals.find((m) => m.day === day && m.slot === slot && m.deletedAt === null);
      if (has) return { meals: s.meals.map((m) => (m === has ? touch(m, p, at) : m)) };
      return { meals: [...s.meals, create<Meal>({ day, slot, place: 'Eating in', food: '', ...p }, at)] };
    }),
    startIllness: (symptom) => {
      const rec = create<Illness>({ symptom, startedAt: now(), endedAt: null, worse: false, note: '' });
      set((s) => ({ illnesses: [rec, ...s.illnesses] }));
      return rec;
    },
    updateIllness: (id, p) => set((s) => ({ illnesses: s.illnesses.map((x) => (x.id === id ? touch(x, p) : x)) })),
    endIllness: (id) => set((s) => ({ illnesses: s.illnesses.map((x) => (x.id === id && x.endedAt === null ? touch(x, { endedAt: now() }) : x)) })),
    removeIllness: (id) => set((s) => ({ illnesses: s.illnesses.map((x) => (x.id === id ? { ...x, deletedAt: now(), updatedAt: now() } : x)) })),
    restoreIllness: (id) => set((s) => ({ illnesses: s.illnesses.map((x) => (x.id === id ? { ...x, deletedAt: null, updatedAt: now() } : x)) })),
    saveCard: (p) => set({ card: touch(get().card, p) }),
    logSleep: (day, min, feel) => set((s) => {
      const old = s.body.find((b) => b.day === day && b.deletedAt === null);
      const sleepMin = min === null ? null : Math.max(0, Math.min(16 * 60, Math.round(min)));
      if (old) return { body: s.body.map((b) => (b === old ? touch(b, { sleepMin, source: 'manual' as const, ...(feel !== undefined ? { sleepFeel: feel } : null) }) : b)) };
      if (sleepMin === null) return {};
      return { body: [...s.body, create<BodyDay>({ day, sleepMin, steps: null, source: 'manual', fetchedAt: now(), ...(feel !== undefined ? { sleepFeel: feel } : null) })] };
    }),
    setHealth: (on) => set((s) => ({ health: { on, at: s.health?.at ?? null } })),
    syncHealth: (days) => set((s) => {
      let body = s.body;
      for (const h of days) {
        if (h.steps == null && h.sleepMin == null) continue;
        const old = body.find((b) => b.day === h.day && b.deletedAt === null);
        if (old) {
          const mine = old.source === 'manual' && old.sleepMin != null;
          body = body.map((b) => (b === old ? touch(b, { steps: h.steps ?? b.steps, sleepMin: mine ? b.sleepMin : h.sleepMin ?? b.sleepMin, fetchedAt: now() }) : b));
        } else {
          body = [...body, create<BodyDay>({ day: h.day, sleepMin: h.sleepMin, steps: h.steps, source: 'health-connect', fetchedAt: now() })];
        }
      }
      return { body, health: { on: s.health?.on ?? true, at: now() } };
    }),
  }),
});
