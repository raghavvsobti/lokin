/**
 * Manifest store, v1 (apk-141bb7b) to v2. Pure: no files are touched here. Recordings and pictures that
 * sat at an absolute cache URI keep it in `legacyUri`, and `adoptLegacyMedia` (boot.ts) moves them
 * into durable storage at launch.
 */
import type { Migration } from '@/lib/store';
import { addDays, dayKey, parseClock, type Day, type Ms } from '@/lib/time';
import type { Raw } from '@/lib/deep';
import { dropSeedStep } from '@/lib/store';

type V1Item = {
  id: string; title: string; text: string; mode: string; times: string[];
  recording: { uri: string | null; name: string; secs: number } | null; since: string; notifs?: string[]; scheduled?: boolean;
};
type V1Pic = { id: string; title: string; area: string; uri?: string; art?: string; bg: string; tall: boolean; for: string[] };
type V1CameTrue = { id: string; title: string; sub: string; when: string; to?: string };
type V1Mark = { read: boolean; heard: boolean; done: boolean };
type V1 = { items: V1Item[]; pictures: V1Pic[]; cameTrue: V1CameTrue[]; marks: Record<string, Record<string, V1Mark>>; lit: string[] };

/** The v1 sample data, as apk-141bb7b built it on first run. */
export function v1Seed(at: Ms): V1 {
  const today = dayKey(at);
  const since = (days: number) => addDays(today, -(days - 1));
  const done = { read: true, heard: true, done: true };
  return {
    items: [
      { id: 'run', title: 'Run 10 km', text: 'I am strong, calm and ready for my 10 km run.', mode: 'Both', times: ['6:30 am', '1:00 pm', '10:00 pm'], recording: { uri: null, name: 'run-10k.m4a', secs: 72 }, since: since(64), notifs: [], scheduled: false },
      { id: 'home', title: 'Home with a balcony', text: 'I am at home in my bright flat with a balcony.', mode: 'Read', times: ['6:30 am'], recording: null, since: since(342), notifs: [], scheduled: false },
      { id: 'japan', title: 'See Japan in spring', text: 'I am walking under the cherry blossoms in Kyoto.', mode: 'Listen', times: ['10:00 pm'], recording: { uri: null, name: 'japan-spring.m4a', secs: 64 }, since: since(281), notifs: [], scheduled: false },
    ],
    pictures: [
      { id: 'p1', title: 'See Japan in spring', area: 'Travel', art: 'mountain', bg: '#fbe0e6', tall: true, for: ['japan', 'run'] },
      { id: 'p2', title: 'Run 10 km', area: 'Body', art: 'shoe', bg: '#e2f0e8', tall: false, for: ['run'] },
      { id: 'p3', title: 'Home with a balcony', area: 'Home', art: 'house', bg: '#fff1bd', tall: false, for: ['home', 'run'] },
      { id: 'p4', title: 'Lead my own team', area: 'Work', art: 'laptop', bg: '#dfeefa', tall: true, for: [] },
      { id: 'p5', title: 'Family trip every year', area: 'Travel', art: 'family', bg: '#ffe7d6', tall: false, for: [] },
      { id: 'p6', title: 'A garden that grows', area: 'Home', art: 'plant', bg: '#ddf1e6', tall: false, for: [] },
    ],
    cameTrue: [
      { id: 'c1', title: 'Promotion at work', sub: 'Manifested for 7 months', when: '3 Aug' },
      { id: 'c2', title: 'Bought my first car', sub: 'Manifested for 1 year', when: 'Mar 2024', to: 'CarCheck' },
    ],
    marks: {
      [today]: {
        'run@6:30 am': done,
        'home@6:30 am': { read: true, heard: false, done: true },
        'run@1:00 pm': done,
        'japan@10:00 pm': { read: false, heard: true, done: true },
      },
    },
    lit: Array.from({ length: 12 }, (_, i) => addDays(today, -(i + 1))),
  };
}

/** The four session keys the first APK marked done on its install day. */
const SEED_MARK_KEYS = ['run@6:30 am', 'home@6:30 am', 'run@1:00 pm', 'japan@10:00 pm'];

/**
 * The first APK wrote 12 sample lit days ending the day before install, and sample marks on the
 * install day. Find that day from the marks and drop exactly those 12 days. With no marks at all
 * nobody ever lit a day, so every lit day is a sample.
 */
function realLit(lit: readonly string[], marks: Record<string, Record<string, unknown>> | undefined): string[] {
  const days = Object.keys(marks ?? {});
  if (days.length === 0) return [];
  const install = days.filter((d) => SEED_MARK_KEYS.some((k) => k in (marks?.[d] ?? {}))).sort()[0];
  if (!install) return [...lit];
  const sample = new Set(Array.from({ length: 12 }, (_, i) => addDays(install as Day, -(i + 1))));
  return lit.filter((d) => !sample.has(d));
}

const minutesOf = (t: string): number => parseClock(t) ?? 9 * 60;

/**
 * v1 to v2. Every row left after the sample drop is the user's: it keeps its id. A recording with no
 * file (only the samples had none) makes no recording record. Lists that are missing (the shared
 * legacy step removes keys that still held the sample) become empty.
 */
export const toV2 = (_seed: (at: Ms) => unknown, empty: () => unknown): Migration => (raw, ctx) => {
  const blank = empty() as Raw;
  const dropped = dropSeedStep(() => v1Seed(ctx.now) as never, (() => ({ ...blank, marks: {} })) as never, ['since', 'notifs', 'scheduled'])(raw, ctx) as unknown as Partial<V1>;
  const rawItems = ((raw as unknown as Partial<V1>).items ?? []) as V1Item[];
  const keptItems = (dropped.items ?? []) as V1Item[];
  const droppedIds = new Set(rawItems.filter((i) => !keptItems.some((k) => k.id === i.id)).map((i) => i.id));
  const at = ctx.now;
  const today = dayKey(at);
  const base = { createdAt: at, updatedAt: at, deletedAt: null };
  const slotId = (itemId: string, t: string) => `${itemId}-${minutesOf(t)}`;

  const recordings: Raw[] = [];
  const items = keptItems.map((i) => {
    let recordingId: string | null = null;
    if (i.recording?.uri) {
      recordingId = `${i.id}-rec`;
      const recorded = /^my-voice/i.test(i.recording.name);
      recordings.push({
        id: recordingId, manifestationId: i.id, media: null, legacyUri: i.recording.uri, missing: false, secs: i.recording.secs,
        source: recorded ? 'recorded' : 'imported', label: recorded ? 'Your voice' : i.recording.name.replace(/\.[^.]+$/, ''), ...base,
      });
    }
    const times = i.times ?? [];
    return {
      id: i.id, title: i.title, titleLocked: false, text: i.text, mode: i.mode,
      slots: times.map((t) => ({ id: slotId(i.id, t), minutes: minutesOf(t) })),
      recordingId, goalId: null, since: i.since ?? today, countsFrom: i.since ?? today, pausedAt: null, cameTrueAt: null, ...base,
    };
  });

  const marks: Raw[] = [];
  for (const [day, byKey] of Object.entries(dropped.marks ?? {})) {
    for (const [key, mk] of Object.entries(byKey)) {
      const cut = key.lastIndexOf('@');
      const itemId = key.slice(0, cut);
      if (droppedIds.has(itemId)) continue;
      const item = items.find((x) => x.id === itemId);
      const slot = item?.slots.find((s) => s.id === slotId(itemId, key.slice(cut + 1)));
      if (!item || !slot) continue;
      marks.push({ id: `${day}:${slot.id}`, manifestationId: itemId, slotId: slot.id, day, read: mk.read, heard: mk.heard, done: mk.done, doneAt: mk.done ? at : null, ...base });
    }
  }

  const pictures = ((dropped.pictures ?? []) as V1Pic[]).map((p, i) => ({
    id: p.id, title: p.title, area: p.area, media: null, legacyUri: p.uri ?? null, missing: false, art: p.art ?? null, bg: p.bg,
    width: 300, height: p.tall ? 400 : 300, manifestationIds: (p.for ?? []).filter((f) => items.some((x) => x.id === f)), sort: i, ...base,
  }));

  const cameTrue = ((dropped.cameTrue ?? []) as V1CameTrue[]).map((c) => ({ id: c.id, manifestationId: null, title: c.title, note: c.sub ?? '', day: today, startedOn: null, goalId: null, ...base }));
  const rawMarks = (raw as unknown as Partial<V1>).marks;
  const lit = realLit(((raw as unknown as Partial<V1>).lit ?? []) as string[], rawMarks);

  return { items, recordings, pictures, marks, cameTrue, lit: [...new Set(lit)].sort() as Day[] } as never;
};
