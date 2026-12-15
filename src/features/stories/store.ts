import { seedId } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create, live, remove as drop, touch, unremove, type BaseRecord } from '@/lib/record';
import { persisted } from '@/lib/store';
import type { Day, Ms } from '@/lib/time';

/** A day or a stretch of days. `to` is left out for a single day. */
export type StoryWhen = { from: Day; to?: Day } | null;

/** A longer piece the person writes once and comes back to. `people` are squad ids, `memoryIds` are memory ids. */
export type Story = BaseRecord & {
  title: string;
  body: string;
  when: StoryWhen;
  people: string[];
  place?: string;
  tags: string[];
  /** Photos and videos copied into the app's own folder. A memory may point at the same files. */
  media: MediaRef[];
  /** The id of the media item shown first. */
  cover?: string;
  memoryIds: string[];
  journalDays: Day[];
};
export type StoriesData = { stories: Story[] };

declare module '@/lib/store' {
  interface StoreDataMap {
    stories: StoriesData;
  }
}

export const MAX_TITLE = 120;
export const MAX_BODY = 20000;

export const empty = (): StoriesData => ({ stories: [] });

/** Sample: four stories with the squad sample people. One is made from two sample memories. */
export const seed = (at: Ms): StoriesData => {
  const squad = (...slugs: string[]) => slugs.map((p) => seedId('squad', p));
  const s = (slug: string, row: Omit<Story, keyof BaseRecord | 'id'>): Story => create<Story>({ id: seedId('stories', slug), ...row }, at);
  return { stories: [
    s('a', {
      title: 'The day we flew off a mountain',
      body: 'Asha booked the paragliding trip without telling anyone. We drove up before sunrise, still half asleep.\n\nThe run-up was the worst part. Then the ground just fell away and everything went quiet. I laughed the whole way down and landed on my back in a field of cows.',
      when: { from: '2025-11-22' }, people: squad('asha', 'kabir'), place: 'Fujairah', tags: ['Travel', 'Funny'], media: [], memoryIds: [], journalDays: [],
    }),
    s('b', {
      title: 'Nani and the mango story',
      body: 'Every summer Nani tells it the same way. The tree, the thief, the neighbour who was never really a thief. We all know the ending and we still ask her to tell it.\n\nI want to remember how she pauses before the last line.',
      when: { from: '2019-06-01', to: '2019-06-30' }, people: squad('nani'), tags: ['Family', 'Childhood'], media: [], memoryIds: [seedId('memories', 'b')], journalDays: [],
    }),
    s('c', {
      title: 'Rooftop dinner, no power',
      body: 'Rohan cooked for eight on a rooftop. Halfway through the main the power went out and the whole street went dark.\n\nWe finished dinner by phone light, then Papa called to check on us and ended up on speaker for an hour.',
      when: { from: '2026-04-18' }, people: squad('rohan', 'asha', 'papa'), place: 'Dubai', tags: ['Friends', 'Funny'], media: [], memoryIds: [seedId('memories', 'e'), seedId('memories', 'd')], journalDays: [],
    }),
    s('d', {
      title: 'How I met Kabir',
      body: 'We were put on the same project by accident. He argued with me about everything for a month. By the end of it we were finishing each other\'s sentences.\n\nWork ended. The friendship did not.',
      when: { from: '2024-12-01', to: '2025-01-31' }, people: squad('kabir'), place: 'Jumeirah', tags: ['Work', 'Friends'], media: [], memoryIds: [], journalDays: [],
    }),
  ] };
};

export type StoryInput = {
  title: string;
  body: string;
  when?: StoryWhen;
  people?: string[];
  place?: string;
  tags?: string[];
  media?: MediaRef[];
  cover?: string;
  memoryIds?: string[];
  journalDays?: Day[];
};

export type StoriesActions = {
  /** Save a story. A blank title or body saves nothing and returns null. */
  add: (input: StoryInput) => string | null;
  update: (id: string, patch: Partial<StoryInput>) => void;
  /** Soft delete. */
  remove: (id: string) => void;
  restore: (id: string) => void;
};

const clean = (s: string | undefined): string | undefined => {
  const t = s?.trim();
  return t ? t : undefined;
};
const tidyTags = (tags: readonly string[]): string[] => {
  const seen = new Set<string>();
  return tags.map((t) => t.trim()).filter((t) => {
    const k = t.toLowerCase();
    if (!t || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};
const uniq = <T,>(a: readonly T[]): T[] => [...new Set(a)];
const tidyWhen = (w: StoryWhen | undefined): StoryWhen => {
  if (!w) return null;
  if (!w.to || w.to === w.from) return { from: w.from };
  return w.to < w.from ? { from: w.to, to: w.from } : { from: w.from, to: w.to };
};
/** A cover must be one of the media. */
const coverOf = (cover: string | undefined, media: readonly MediaRef[]): string | undefined =>
  cover && media.some((m) => m.id === cover) ? cover : undefined;

export const useStories = persisted('stories', {
  version: 2,
  empty,
  seed,
  media: (d) => d.stories.flatMap((s) => s.media),
  actions: (set): StoriesActions => ({
    add: (input) => {
      const title = input.title.trim().slice(0, MAX_TITLE);
      const body = input.body.trim().slice(0, MAX_BODY);
      if (!title || !body) return null;
      const media = input.media ?? [];
      const row = create<Story>({
        title, body, when: tidyWhen(input.when), people: uniq(input.people ?? []), place: clean(input.place), tags: tidyTags(input.tags ?? []),
        media, cover: coverOf(input.cover, media), memoryIds: uniq(input.memoryIds ?? []), journalDays: uniq(input.journalDays ?? []).sort(),
      });
      set((s) => ({ stories: [...s.stories, row] }));
      return row.id;
    },
    update: (id, patch) => set((s) => ({
      stories: s.stories.map((st) => {
        if (st.id !== id || st.deletedAt !== null) return st;
        const next: Partial<Omit<Story, keyof BaseRecord>> = {};
        if (patch.title !== undefined) {
          const title = patch.title.trim().slice(0, MAX_TITLE);
          if (!title) return st;
          next.title = title;
        }
        if (patch.body !== undefined) {
          const body = patch.body.trim().slice(0, MAX_BODY);
          if (!body) return st;
          next.body = body;
        }
        if (patch.when !== undefined) next.when = tidyWhen(patch.when);
        if (patch.people) next.people = uniq(patch.people);
        if ('place' in patch) next.place = clean(patch.place);
        if (patch.tags) next.tags = tidyTags(patch.tags);
        if (patch.memoryIds) next.memoryIds = uniq(patch.memoryIds);
        if (patch.journalDays) next.journalDays = uniq(patch.journalDays).sort();
        const media = patch.media ?? st.media;
        if (patch.media) next.media = patch.media;
        if (patch.media || 'cover' in patch) next.cover = coverOf('cover' in patch ? patch.cover : st.cover, media);
        return touch(st, next);
      }),
    })),
    remove: (id) => set((s) => ({ stories: s.stories.map((st) => (st.id === id ? drop(st) : st)) })),
    restore: (id) => set((s) => ({ stories: s.stories.map((st) => (st.id === id ? unremove(st) : st)) })),
  }),
});

/** Live stories in the order they were saved. Sort them with `sortStories`. */
export const liveStories = (d: Pick<StoriesData, 'stories'>): Story[] => live(d.stories);

export const findStory = (d: Pick<StoriesData, 'stories'>, id: string | undefined): Story | undefined =>
  id ? d.stories.find((s) => s.id === id && s.deletedAt === null) : undefined;
