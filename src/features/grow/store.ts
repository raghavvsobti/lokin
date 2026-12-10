import { newId } from '@/lib/id';
import { create, purgeTombstones, remove, touch, unremove } from '@/lib/record';
import { dropSeedStep, persisted, type Migration } from '@/lib/store';
import { addDays, dayKey, now, type Day, type Ms } from '@/lib/time';
import { MAX_NAME, MAX_TOPIC, type PracticeLog, type Skill, type SkillNudge, type Topic } from './logic';

export type { PracticeLog, Skill, Topic } from './logic';

type GrowData = { skills: Skill[]; logs: PracticeLog[]; topics: Topic[] };

type GrowActions = {
  addSkill: (name: string, targetHours: number, extra?: { perWeek?: number; nudge?: SkillNudge | null }) => string;
  editSkill: (id: string, patch: { name?: string; targetHours?: number }) => void;
  removeSkill: (id: string) => void;
  restoreSkill: (id: string) => void;
  logPractice: (skillId: string, minutes: number, day?: Day, note?: string) => string;
  removeLog: (id: string) => void;
  restoreLog: (id: string) => void;
  addTopic: (title: string, mins: number, extra?: { link?: string | null; note?: string }) => string;
  editTopic: (id: string, patch: { title?: string; mins?: number; link?: string | null; note?: string }) => void;
  removeTopic: (id: string) => void;
  restoreTopic: (id: string) => void;
  /** Mark learned on `day`. A topic learned on another day keeps its date. */
  markLearned: (id: string, day?: Day) => void;
  /** Undo a learned mark. Only a topic learned today can be reopened. */
  unlearn: (id: string, today?: Day) => boolean;
  /** A fresh copy of a learned topic at the end of the list. */
  learnAgain: (id: string) => string | null;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    grow: GrowData;
  }
}

/** A fresh install: no skills, no topics. */
export const empty = (): GrowData => ({ skills: [], logs: [], topics: [] });

const sid = (slug: string) => `seed:grow:${slug}`;

/** Sample skills and topics from the Grow artboard. Hours are logs on every other day. */
export const seed = (at: Ms = now()): GrowData => {
  const today = dayKey(at);
  const mk = <T extends { id: string }>(r: Omit<T, 'createdAt' | 'updatedAt' | 'deletedAt'>) =>
    ({ ...r, createdAt: at, updatedAt: at, deletedAt: null }) as unknown as T;
  const skills = [
    { slug: 'guitar', name: 'Guitar', target: 20, hours: 12 },
    { slug: 'cooking', name: 'Cooking', target: 20, hours: 7 },
    { slug: 'spanish', name: 'Spanish', target: 20, hours: 4 },
  ];
  return {
    skills: skills.map((s) => mk<Skill>({ id: sid(s.slug), name: s.name, targetHours: s.target, priorMinutes: 0 })),
    logs: skills.flatMap((s) =>
      Array.from({ length: s.hours }, (_, i) =>
        mk<PracticeLog>({ id: sid(`${s.slug}-log-${i}`), skillId: sid(s.slug), day: addDays(today, -(1 + i * 2)), minutes: 60, note: '' }),
      ),
    ),
    topics: [
      ['planes', 'How do planes stay up?', 10],
      ['sky', 'Why is the sky blue?', 5],
      ['interest', 'How does compound interest work?', 10],
      ['bread', 'What makes bread rise?', 5],
      ['vaccines', 'How do vaccines train the body?', 15],
    ].map(([slug, title, mins], i) =>
      mk<Topic>({ id: sid(String(slug)), title: String(title), mins: Number(mins), link: null, note: '', learnedOn: null, learnedAt: null, sort: i }),
    ),
  };
};

/* ---------- v1 (apk-141bb7b) ---------- */

type V1 = { skills?: unknown[]; topics?: unknown[]; saidOn?: string };

const v1Seed = () => ({
  skills: [
    { id: 'guitar', name: 'Guitar', hours: 12, target: 20 },
    { id: 'cooking', name: 'Cooking', hours: 7, target: 20 },
    { id: 'spanish', name: 'Spanish', hours: 4, target: 20 },
  ],
  topics: [
    { id: 't1', title: 'How do planes stay up?', mins: 10 },
    { id: 't2', title: 'Why is the sky blue?', mins: 5 },
    { id: 't3', title: 'How does compound interest work?', mins: 10 },
    { id: 't4', title: 'What makes bread rise?', mins: 5 },
    { id: 't5', title: 'How do vaccines train the body?', mins: 15 },
  ],
  saidOn: '',
});

type V1Skill = { id: string; name: string; hours?: number; target?: number; targetHours?: number };
type V1Topic = { id: string; title: string; mins: number; doneOn?: string };

/**
 * v1 to v2. The shared legacy step has already removed the first APK's sample rows, so everything
 * left is the user's: keep every row and its id. Hours become `priorMinutes` on the skill (no made-up
 * log), `doneOn` becomes `learnedOn`, `saidOn` goes. Rows already in v2 shape pass through.
 */
export const toV2: Migration = (raw, ctx) => {
  const old = dropSeedStep(v1Seed as never, (() => ({ skills: [], topics: [], saidOn: '' })) as never)(raw, ctx) as V1;
  const base = { createdAt: ctx.now, updatedAt: ctx.now, deletedAt: null };
  const skills = ((old.skills ?? []) as (V1Skill & { priorMinutes?: number })[]).map(({ hours, target, targetHours, priorMinutes, ...rest }) => ({
    ...base,
    ...rest,
    targetHours: Math.max(1, targetHours ?? target ?? 1),
    priorMinutes: Math.max(0, (priorMinutes ?? 0) + Math.round((hours ?? 0) * 60)),
  }));
  const logs = ((raw as { logs?: unknown[] }).logs ?? []) as PracticeLog[];
  const topics = ((old.topics ?? []) as (V1Topic & Partial<Topic>)[]).map((t, i) => {
    const { doneOn, ...rest } = t;
    return { ...base, link: null, note: '', learnedAt: null, sort: i, ...rest, learnedOn: t.learnedOn ?? doneOn ?? null };
  });
  return { skills, logs, topics } as never;
};

export const useGrow = persisted('grow', {
  version: 2,
  empty,
  seed,
  migrations: { 2: toV2 },
  actions: (set, get): GrowActions => {
    const nextSort = () => Math.max(-1, ...get().topics.map((t) => t.sort)) + 1;
    return {
      addSkill: (name, targetHours, extra = {}) => {
        const s = create<Skill>({
          name: name.trim().slice(0, MAX_NAME), targetHours, priorMinutes: 0, perWeek: Math.max(0, Math.round(extra.perWeek ?? 0)), nudge: extra.nudge ?? null,
        });
        set((d) => ({ skills: [...d.skills, s] }));
        return s.id;
      },
      editSkill: (id, patch) =>
        set((d) => ({
          skills: d.skills.map((s) => (s.id === id ? touch(s, { ...patch, ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, MAX_NAME) } : {}) }) : s)),
        })),
      removeSkill: (id) => set((d) => ({ skills: purgeTombstones(d.skills.map((s) => (s.id === id ? remove(s) : s)), now()) })),
      restoreSkill: (id) => set((d) => ({ skills: d.skills.map((s) => (s.id === id ? unremove(s) : s)) })),
      logPractice: (skillId, minutes, day = dayKey(), note = '') => {
        const l = create<PracticeLog>({ id: newId(), skillId, day, minutes, note: note.trim() });
        set((d) => ({ logs: [...d.logs, l] }));
        return l.id;
      },
      removeLog: (id) => set((d) => ({ logs: d.logs.map((l) => (l.id === id ? remove(l) : l)) })),
      restoreLog: (id) => set((d) => ({ logs: d.logs.map((l) => (l.id === id ? unremove(l) : l)) })),
      addTopic: (title, mins, extra = {}) => {
        const t = create<Topic>({
          title: title.trim().slice(0, MAX_TOPIC), mins, link: extra.link?.trim() || null, note: extra.note?.trim() ?? '', learnedOn: null, learnedAt: null, sort: nextSort(),
        });
        set((d) => ({ topics: [...d.topics, t] }));
        return t.id;
      },
      editTopic: (id, patch) =>
        set((d) => ({
          topics: d.topics.map((t) =>
            t.id === id
              ? touch(t, {
                  ...(patch.title !== undefined ? { title: patch.title.trim().slice(0, MAX_TOPIC) } : {}),
                  ...(patch.mins !== undefined ? { mins: patch.mins } : {}),
                  ...(patch.link !== undefined ? { link: patch.link?.trim() || null } : {}),
                  ...(patch.note !== undefined ? { note: patch.note.trim() } : {}),
                })
              : t,
          ),
        })),
      removeTopic: (id) => set((d) => ({ topics: purgeTombstones(d.topics.map((t) => (t.id === id ? remove(t) : t)), now()) })),
      restoreTopic: (id) => set((d) => ({ topics: d.topics.map((t) => (t.id === id ? unremove(t) : t)) })),
      markLearned: (id, day = dayKey()) =>
        set((d) => ({ topics: d.topics.map((t) => (t.id === id && t.learnedOn === null ? touch(t, { learnedOn: day, learnedAt: now() }) : t)) })),
      unlearn: (id, today = dayKey()) => {
        const t = get().topics.find((x) => x.id === id);
        if (!t || t.learnedOn !== today) return false;
        set((d) => ({ topics: d.topics.map((x) => (x.id === id ? touch(x, { learnedOn: null, learnedAt: null }) : x)) }));
        return true;
      },
      learnAgain: (id) => {
        const t = get().topics.find((x) => x.id === id);
        if (!t) return null;
        const copy = create<Topic>({ title: t.title, mins: t.mins, link: t.link, note: t.note, learnedOn: null, learnedAt: null, sort: nextSort() });
        set((d) => ({ topics: [...d.topics, copy] }));
        return copy.id;
      },
    };
  },
});
