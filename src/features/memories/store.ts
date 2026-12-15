import { seedId } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create, live, remove as drop, touch, unremove, type BaseRecord } from '@/lib/record';
import { persisted } from '@/lib/store';
import { addDays, dayKey, parseDay, yearlyDay, type Day, type Ms } from '@/lib/time';

/** One small moment worth keeping. `people` are squad person ids. */
export type Memory = BaseRecord & {
  text: string;
  day: Day;
  people: string[];
  place?: string;
  /** Photos copied into the app's own folder. */
  media: MediaRef[];
  /** The journal page for this day, when the memory was linked to it. */
  journalDay?: Day;
};
export type MemoriesData = { memories: Memory[] };

declare module '@/lib/store' {
  interface StoreDataMap {
    memories: MemoriesData;
  }
}

export const MAX_TEXT = 4000;

export const empty = (): MemoriesData => ({ memories: [] });

/** Sample: six moments over the last year, one on today's day a year ago. The people are the squad sample. */
export const seed = (at: Ms): MemoriesData => {
  const today = dayKey(at);
  const { y, m, d } = parseDay(today);
  const m1 = (slug: string, day: Day, text: string, people: string[], place?: string): Memory =>
    create<Memory>({ id: seedId('memories', slug), text, day, people: people.map((p) => seedId('squad', p)), place, media: [] }, at);
  return { memories: [
    m1('a', addDays(today, -6), 'Asha dragged me to a pottery class. My bowl came out lopsided and I love it.', ['asha'], 'Dubai'),
    m1('b', addDays(today, -31), 'Nani told the mango story again. Same ending, still funny.', ['nani']),
    m1('c', addDays(today, -78), 'Long walk with Kabir after work. We solved nothing and felt better.', ['kabir'], 'Jumeirah'),
    m1('d', addDays(today, -140), 'Papa fixed the bike chain and would not let me help.', ['papa']),
    m1('e', addDays(today, -230), 'Rohan\'s rooftop dinner. The power went out and we ate by phone light.', ['rohan', 'asha'], 'Dubai'),
    m1('f', yearlyDay(y - 1, m, d, 'feb28'), 'First day at the new gym. Terrified, went anyway.', []),
  ] };
};

export type MemoryInput = { text: string; day?: Day; people?: string[]; place?: string; media?: MediaRef[]; journalDay?: Day };

export type MemoriesActions = {
  /** Save a memory. Blank text saves nothing and returns null. */
  add: (input: MemoryInput) => string | null;
  update: (id: string, patch: Partial<Omit<MemoryInput, 'day'>> & { day?: Day }) => void;
  /** Soft delete. */
  remove: (id: string) => void;
  restore: (id: string) => void;
};

const clean = (s: string | undefined): string | undefined => {
  const t = s?.trim();
  return t ? t : undefined;
};

export const useMemories = persisted('memories', {
  version: 2,
  empty,
  seed,
  media: (d) => d.memories.flatMap((m) => m.media),
  actions: (set): MemoriesActions => ({
    add: (input) => {
      const text = input.text.trim().slice(0, MAX_TEXT);
      if (!text) return null;
      const row = create<Memory>({
        text, day: input.day ?? dayKey(), people: [...new Set(input.people ?? [])], place: clean(input.place), media: input.media ?? [], journalDay: input.journalDay,
      });
      set((s) => ({ memories: [...s.memories, row] }));
      return row.id;
    },
    update: (id, patch) => set((s) => ({
      memories: s.memories.map((m) => {
        if (m.id !== id || m.deletedAt !== null) return m;
        const next: Partial<Omit<Memory, keyof BaseRecord>> = { ...patch, place: 'place' in patch ? clean(patch.place) : m.place };
        if (patch.text !== undefined) {
          const text = patch.text.trim().slice(0, MAX_TEXT);
          if (!text) return m;
          next.text = text;
        }
        if (patch.people) next.people = [...new Set(patch.people)];
        return touch(m, next);
      }),
    })),
    remove: (id) => set((s) => ({ memories: s.memories.map((m) => (m.id === id ? drop(m) : m)) })),
    restore: (id) => set((s) => ({ memories: s.memories.map((m) => (m.id === id ? unremove(m) : m)) })),
  }),
});

/** Live memories, newest day first (then newest saved). */
export const liveMemories = (d: Pick<MemoriesData, 'memories'>): Memory[] =>
  live(d.memories).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.createdAt - a.createdAt));

export const findMemory = (d: Pick<MemoriesData, 'memories'>, id: string | undefined): Memory | undefined =>
  id ? d.memories.find((m) => m.id === id && m.deletedAt === null) : undefined;

