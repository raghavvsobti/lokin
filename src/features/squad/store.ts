import type { MediaRef } from '@/lib/media';
import { newId, seedId, type Id } from '@/lib/id';
import { create, live, remove, touch, unremove, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted, type Full } from '@/lib/store';
import { addDays, dayKey, DAY_MS, now as clockNow, parseDay, type Ms } from '@/lib/time';
import { zoneByName } from './zones';

export type Pronoun = 'her' | 'him' | 'them';
export const PRONOUNS: readonly Pronoun[] = ['her', 'him', 'them'];

export type Rel = 'Friend' | 'Family' | 'Relative' | 'Work';
export const RELS: readonly Rel[] = ['Friend', 'Family', 'Relative', 'Work'];

/** A day in the year. `m` is 0-based like JavaScript dates (0 = January). */
export type DayMonth = { d: number; m: number };
export type Birthday = DayMonth & { y?: number; feb29?: 'feb28' | 'mar1' };

export type Person = BaseRecord & {
  name: string;
  /** The one line under the name on Person. */
  note?: string;
  /**
   * When a birthday or a phone was first filled in, set once and never moved by later edits. Spark pays the
   * "filled in" bonus on this day. Missing means the bonus is not owed (people from before it existed).
   */
  filledAt?: Ms;
  rel: Rel;
  /** A photo copied into the app's own folder. */
  photo?: MediaRef;
  /** How `photo` is framed in its circle: the point of the picture in the middle and the zoom. Unset is the plain middle crop. */
  photoFocus?: { x: number; y: number; zoom: number };
  /** A photo uri from before photos were copied (build apk-141bb7b). Shown when `photo` is absent. */
  photoUri?: string;
  /** E.164 when it could be worked out, else what was typed. */
  phone?: string;
  /** Their other numbers. `phone` is the main one and is never repeated here. Read both with `numbersOf`. */
  phones?: string[];
  /** Instagram handle, lower case, no @. Only used to open their profile. */
  insta?: string;
  birthday?: Birthday;
  anniversary?: DayMonth & { feb29?: 'feb28' | 'mar1' };
  /** IANA zone, for the 12 am wish. */
  tz?: string;
  city?: string;
  /** Keep in touch gap in days. Null means no call gap. */
  everyDays: number | null;
  ideas?: string;
  lastGift?: string;
  sizes?: string;
  /** How Today's Brief refers to them ("thinks you ghosted her"). Unset reads "them". */
  pronoun?: Pronoun;
  /** The phone contact they came from (swipe deck), so the deck never offers them again. */
  contactId?: string;
  /** Other phone contacts that are this same person. */
  contactIds?: string[];
  /** What you call them in a wish: "Kuber bhaiya", "Mumma". Unset uses the first name. */
  callAs?: string;
  /** The user's own wish text. Else a template for the relationship. */
  wish?: string;
  /** The year the user last opened WhatsApp for this birthday. */
  wishedYear?: number;
  /** One extra wish ping set from Midnight ("Later today"). */
  nudgeAt?: Ms;
  /** P2: the squad link to a Betterish account. */
  linkId?: string | null;
  /** Things to bring up next time you talk. Optional, so older saved people need no migration. */
  talk?: TalkPoint[];
};

/** One thing to bring up. `doneAt` is set once it was talked about. */
export type TalkPoint = { id: string; text: string; addedAt: Ms; doneAt?: Ms };

export type CallSource = 'manual' | 'quickadd' | 'mutual' | 'import' | 'auto';
export type CallApp = 'phone' | 'whatsapp' | 'botim';
/** A call. Rows read from the phone (`source: 'auto'`) also carry the app, how long it ran and a `key` that stops repeats. */
export type CallLog = BaseRecord & {
  personId: Id; at: Ms; source: CallSource;
  app?: CallApp; durationSec?: number; video?: boolean; dir?: 'in' | 'out';
  /** What you talked about, added after the call. */
  note?: string;
  key?: string;
};
export type TextApp = 'sms' | 'whatsapp' | 'botim';
/** Texts they sent you. One row per burst: more messages within 30 minutes raise `count` and move `at`. */
export type TextLog = BaseRecord & { personId: Id; at: Ms; app: TextApp; count: number; key: string };
/** A saved contact you talked to who is not in Squad. */
export type Suggestion = { key: string; name: string; phone?: string; at: Ms; durationSec: number; app: CallApp };
/** Which sources feed the call and text logs. All off until turned on. */
export type Track = { calls: boolean; apps: boolean; texts: boolean; suggest: boolean; callsSync?: Ms; smsSync?: Ms };
export const TRACK_OFF: Track = { calls: false, apps: false, texts: false, suggest: false };

/** New rows from the phone, already matched to people. */
export type AutoBatch = {
  calls: { key: string; personId: Id; at: Ms; app: CallApp; durationSec: number; video?: boolean; dir?: 'in' | 'out' }[];
  texts: { key: string; personId: Id; at: Ms; app: TextApp }[];
  suggestions: Suggestion[];
  skips?: string[];
  /** Suggestion keys that now belong to someone in Squad. */
  drop?: string[];
  callsSync?: Ms;
  smsSync?: Ms;
};
export const TEXT_BURST_MS = 30 * 60e3;
export const SUGGEST_KEEP_MS = 14 * DAY_MS;

export type ShareSpan = '15 min' | '1 hour' | '8 hours';
export const SPANS: readonly ShareSpan[] = ['15 min', '1 hour', '8 hours'];
export const SPAN_MS: Record<ShareSpan, number> = { '15 min': 15 * 60e3, '1 hour': 60 * 60e3, '8 hours': 8 * 60 * 60e3 };

export type SquadData = {
  people: Person[];
  calls: CallLog[];
  /** Ghost mode: nothing is shared. The default, and the only state without squad accounts (P2). */
  ghost: boolean;
  span: ShareSpan;
  /** The one time "Exact alarms are off" note on Squad was dismissed. */
  exactNoteSeen?: boolean;
  /** Phone contact ids swiped left in the deck. They do not come back. */
  contactSkips?: string[];
  texts?: TextLog[];
  track?: Track;
  /** Saved contacts you talked to who are not in Squad, newest first. */
  suggest?: Suggestion[];
  /** Suggestion keys you said "Not now" to. They do not come back. */
  suggestSkips?: string[];
};

/** What a screen supplies to add a person. */
export type PersonInput = Omit<Person, keyof BaseRecord | 'everyDays'> & { everyDays?: number | null };

type SquadActions = {
  addPerson: (input: PersonInput, opts?: { spokeRecently?: boolean }) => Id;
  updatePerson: (id: Id, patch: Partial<Omit<Person, keyof BaseRecord>>) => void;
  /** Soft delete the person and their call logs. */
  deletePerson: (id: Id) => void;
  /** Undo `deletePerson` inside the undo window. */
  restorePerson: (id: Id) => void;
  logCall: (personId: Id, at?: Ms, source?: CallSource) => Id;
  removeCall: (id: Id) => void;
  restoreCall: (id: Id) => void;
  /** The user opened WhatsApp for this birthday: the 8 am nudge is not needed. */
  markWished: (id: Id, year: number) => void;
  setSpan: (span: ShareSpan) => void;
  /** The user saw the exact alarm note: it does not return. */
  seeExactNote: () => void;
  /** Swipe left: this contact is not offered again. */
  skipContact: (contactId: string) => void;
  unskipContact: (contactId: string) => void;
  /** Add a talking point. Blank text adds nothing. Returns the new id, or null. */
  addTalk: (personId: Id, text: string) => string | null;
  /** Tick a talking point done, or put it back. */
  doneTalk: (personId: Id, talkId: string, done: boolean) => void;
  removeTalk: (personId: Id, talkId: string) => void;
  /** Add calls, texts and suggestions read from the phone. Rows already seen, even removed ones, are skipped. */
  addAuto: (b: AutoBatch) => void;
  /** Write or clear the note on a call. */
  noteCall: (id: Id, note: string) => void;
  setTrack: (patch: Partial<Track>) => void;
  skipSuggest: (key: string) => void;
  /** Add a suggested contact to Squad and log the call you had. Returns the new person's id, or null. */
  addSuggested: (key: string) => Id | null;
  /** @deprecated Use `logCall`. Kept for Quick add until it moves to `squad/actions.ts`. */
  spoke: (id: Id) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    squad: SquadData;
  }
}

/** A fresh install: nobody added, ghost mode. */
export const empty = (): Full<SquadData> => ({
  people: [], calls: [], ghost: true, span: '1 hour',
  exactNoteSeen: undefined, contactSkips: undefined, texts: undefined, track: undefined, suggest: undefined, suggestSkips: undefined,
});

/** First-run sample data from the Squad artboards. Rohan's birthday is the day after `now`, so the hero reads like the design. */
export const seed = (at: Ms = clockNow()): SquadData => {
  const tomorrow = parseDay(addDays(dayKey(at), 1));
  const p = (slug: string, d: Omit<Person, keyof BaseRecord>): Person => create<Person>({ ...d, id: seedId('squad', slug) }, at);
  const call = (slug: string, daysAgo: number): CallLog =>
    create<CallLog>({ id: seedId('squad', `call-${slug}`), personId: seedId('squad', slug), at: at - daysAgo * DAY_MS, source: 'manual' }, at);
  return {
    people: [
      p('rohan', { name: 'Rohan Mehta', rel: 'Friend', birthday: { d: tomorrow.d, m: tomorrow.m - 1 }, city: 'Dubai', tz: 'Asia/Dubai', everyDays: null, wish: 'Happy birthday, Rohan. Have a great year. Dinner is on me this weekend.' }),
      p('asha', { name: 'Asha', note: 'Bestie since college', rel: 'Friend', birthday: { d: 3, m: 2 }, anniversary: { d: 18, m: 10 }, pronoun: 'her', everyDays: 14, ideas: 'Pottery class', lastGift: 'Blue scarf', sizes: 'M, shoe 38',
        talk: [{ id: seedId('squad', 'talk-asha-1'), text: 'Ask how the pottery class is going', addedAt: at }, { id: seedId('squad', 'talk-asha-2'), text: 'Plan the Dubai weekend', addedAt: at }] }),
      p('nani', { name: 'Nani', rel: 'Family', everyDays: 3, talk: [{ id: seedId('squad', 'talk-nani-1'), text: 'Ask for the mango pickle recipe', addedAt: at }] }),
      p('kabir', { name: 'Kabir', rel: 'Friend', everyDays: 30 }),
      p('papa', { name: 'Papa', rel: 'Family', everyDays: null }),
    ],
    calls: [call('asha', 21), call('nani', 2), call('kabir', 21)],
    ghost: true,
    span: '1 hour',
  };
};

/* ---------- v1 (build apk-141bb7b) ---------- */

type V1Person = {
  id: string; name: string; note?: string; rel: Rel; photo?: string; phone?: string; birthday?: DayMonth; city?: string; anniversary?: DayMonth;
  every: number | null; lastSpoke?: string; ideas?: string; lastGift?: string; sizes?: string; sharing?: boolean; wish?: string; notifIds?: string[];
};
type V1Data = { people: V1Person[]; share: { on: boolean; span: ShareSpan; until: number | null } };

/** The first build's sample data, used to drop rows the user never changed (D6). Not for new code. */
export const v1Seed = (at: Ms = clockNow()): V1Data => {
  const ago = (days: number) => new Date(at - days * DAY_MS).toISOString();
  const tomorrow = new Date(at + DAY_MS);
  return {
    people: [
      { id: 'rohan', name: 'Rohan Mehta', rel: 'Friend', birthday: { d: tomorrow.getDate(), m: tomorrow.getMonth() }, city: 'Dubai', every: null, wish: 'Happy birthday, Rohan. Have a great year. Dinner is on me this weekend.' },
      { id: 'asha', name: 'Asha', note: 'Bestie since college', rel: 'Friend', birthday: { d: 3, m: 2 }, anniversary: { d: 18, m: 10 }, every: 14, lastSpoke: ago(21), ideas: 'Pottery class', lastGift: 'Blue scarf', sizes: 'M, shoe 38', sharing: true },
      { id: 'nani', name: 'Nani', rel: 'Family', every: 3, lastSpoke: ago(2) },
      { id: 'kabir', name: 'Kabir', rel: 'Friend', every: 30, lastSpoke: ago(21) },
      { id: 'papa', name: 'Papa', rel: 'Family', every: null, sharing: true },
    ],
    share: { on: true, span: '1 hour', until: at + SPAN_MS['1 hour'] },
  };
};

const SHARE_EMPTY = { people: [] as V1Person[], share: { on: false, span: '1 hour' as ShareSpan, until: null as number | null } };

/** Turn v1 data into the v2 shape. Keeps every person. `lastSpoke` becomes a call log. Sharing flags and notification ids go. */
export function fromV1(old: Partial<V1Data> & Record<string, unknown>, at: Ms): SquadData {
  const people: Person[] = [];
  const calls: CallLog[] = [];
  for (const p of old.people ?? []) {
    const { every, lastSpoke, photo, sharing: _sharing, notifIds: _ids, ...rest } = p;
    void _sharing;
    void _ids;
    const person = create<Person>({
      ...rest,
      everyDays: every ?? null,
      ...(photo ? { photoUri: photo } : {}),
      ...(p.city && zoneByName(p.city) ? { tz: zoneByName(p.city)?.tz } : {}),
    } as never, at);
    people.push({ ...person, id: p.id });
    const t = lastSpoke ? Date.parse(lastSpoke) : NaN;
    if (!Number.isNaN(t)) calls.push(create<CallLog>({ personId: p.id, at: t, source: 'manual' }, at));
  }
  return { people, calls, ghost: true, span: old.share?.span ?? '1 hour' };
}

const dropV1Seed = dropSeedStep<V1Data>(v1Seed, () => SHARE_EMPTY as V1Data, ['lastSpoke', 'birthday', 'until']);

const patchOne = <T extends BaseRecord>(list: T[], id: Id, fn: (r: T) => T): T[] => list.map((r) => (r.id === id ? fn(r) : r));

export const useSquad = persisted('squad', {
  version: 2,
  empty,
  // What this phone allowed, read and skipped. Saved here and never synced: the permissions and contact ids are this phone's own.
  local: ['exactNoteSeen', 'contactSkips', 'texts', 'track', 'suggest', 'suggestSkips'],
  seed,
  migrations: {
    2: (old, ctx) => {
      // Rows already in the v2 shape (and the v2 sample rows) pass through. Sample rows are dropped.
      const keepRows = <R extends { id?: unknown }>(rows: unknown): R[] =>
        (Array.isArray(rows) ? (rows as R[]) : []).filter((r) => typeof r.id !== 'string' || !r.id.startsWith('seed:'));
      const v2 = (r: { createdAt?: unknown }) => typeof r.createdAt === 'number';
      const people = keepRows<Person & V1Person>(old.people);
      const migrated = fromV1({ ...(dropV1Seed({ ...old, people: people.filter((p) => !v2(p)) } as never, ctx) as object), } as never, ctx.now);
      return {
        ...migrated,
        people: [...people.filter(v2).map((p) => p as Person), ...migrated.people],
        calls: [...keepRows<CallLog>(old.calls), ...migrated.calls],
      } as never;
    },
  },
  media: (d) => d.people.filter((p) => p.photo).map((p) => p.photo!),
  actions: (set, get): SquadActions => ({
    addPerson: (input, opts) => {
      const person = create<Person>({ ...input, everyDays: input.everyDays ?? null } as never);
      // Made with a birthday or a phone: filled the moment it was made.
      if (person.birthday || person.phone) person.filledAt = person.createdAt;
      set((s) => ({
        people: [...s.people, person],
        calls: opts?.spokeRecently ? [...s.calls, create<CallLog>({ personId: person.id, at: clockNow(), source: 'manual' })] : s.calls,
      }));
      return person.id;
    },
    skipContact: (cid) => set((s) => ({ contactSkips: [...new Set([...(s.contactSkips ?? []), cid])] })),
    unskipContact: (cid) => set((s) => ({ contactSkips: (s.contactSkips ?? []).filter((x) => x !== cid) })),
    updatePerson: (id, patch) => set((s) => ({
      people: patchOne(s.people, id, (p) => {
        const next = touch(p, patch);
        // The first time a person goes from having neither to having one of them. After that the day never moves.
        return p.filledAt === undefined && !(p.birthday || p.phone) && (next.birthday || next.phone) ? { ...next, filledAt: next.updatedAt } : next;
      }),
    })),
    deletePerson: (id) =>
      set((s) => ({
        people: patchOne(s.people, id, (p) => remove(p)),
        calls: s.calls.map((c) => (c.personId === id && c.deletedAt === null ? remove(c) : c)),
        texts: (s.texts ?? []).map((t) => (t.personId === id && t.deletedAt === null ? remove(t) : t)),
      })),
    restorePerson: (id) => {
      const at = get().people.find((p) => p.id === id)?.deletedAt;
      if (at == null) return;
      set((s) => ({
        people: patchOne(s.people, id, (p) => unremove(p)),
        // Only the logs that went with the person come back, not ones removed earlier.
        calls: s.calls.map((c) => (c.personId === id && c.deletedAt !== null && Math.abs(c.deletedAt - at) < 1000 ? unremove(c) : c)),
        texts: s.texts?.map((t) => (t.personId === id && t.deletedAt !== null && Math.abs(t.deletedAt - at) < 1000 ? unremove(t) : t)),
      }));
    },
    logCall: (personId, at = clockNow(), source = 'manual') => {
      const log = create<CallLog>({ personId, at, source });
      set((s) => ({ calls: [...s.calls, log] }));
      return log.id;
    },
    removeCall: (id) => set((s) => ({ calls: patchOne(s.calls, id, (c) => remove(c)) })),
    restoreCall: (id) => set((s) => ({ calls: patchOne(s.calls, id, (c) => unremove(c)) })),
    markWished: (id, year) => set((s) => ({ people: patchOne(s.people, id, (p) => touch(p, { wishedYear: year, nudgeAt: undefined })) })),
    setSpan: (span) => set({ span }),
    seeExactNote: () => set({ exactNoteSeen: true }),
    spoke: (id) => get().logCall(id, clockNow(), 'quickadd'),
    addAuto: (b) => set((s) => mergeAuto(s, b)),
    noteCall: (id, note) => set((s) => ({ calls: patchOne(s.calls, id, (c) => touch(c, { note: note.trim() || undefined })) })),
    setTrack: (patch) => set((s) => ({ track: { ...TRACK_OFF, ...s.track, ...patch } })),
    skipSuggest: (key) => set((s) => ({ suggestSkips: [...new Set([...(s.suggestSkips ?? []), key])], suggest: (s.suggest ?? []).filter((x) => x.key !== key) })),
    addSuggested: (key) => {
      const g = (get().suggest ?? []).find((x) => x.key === key);
      if (!g) return null;
      const id = get().addPerson({ name: g.name.trim(), rel: 'Friend', ...(g.phone ? { phone: g.phone } : {}) });
      const call = create<CallLog>({ personId: id, at: g.at, source: 'auto', app: g.app, durationSec: g.durationSec, key: `s:${key}:${g.at}` });
      set((s) => ({ calls: [...s.calls, call], suggest: (s.suggest ?? []).filter((x) => x.key !== key) }));
      return id;
    },
    addTalk: (personId, text) => {
      const t = text.trim();
      if (!t) return null;
      const id = newId();
      set((s) => ({ people: patchOne(s.people, personId, (p) => touch(p, { talk: [...(p.talk ?? []), { id, text: t, addedAt: clockNow() }] })) }));
      return id;
    },
    doneTalk: (personId, talkId, done) =>
      set((s) => ({
        people: patchOne(s.people, personId, (p) => touch(p, { talk: (p.talk ?? []).map((t) => (t.id !== talkId ? t : done ? { ...t, doneAt: clockNow() } : { id: t.id, text: t.text, addedAt: t.addedAt })) })),
      })),
    removeTalk: (personId, talkId) => set((s) => ({ people: patchOne(s.people, personId, (p) => touch(p, { talk: (p.talk ?? []).filter((t) => t.id !== talkId) })) })),
  }),
});

/** Fold rows read from the phone into the store. Pure, so it is tested on its own. */
export function mergeAuto(s: SquadData, b: AutoBatch, at: Ms = clockNow()): Partial<SquadData> {
  const alive = new Set(s.people.filter((p) => p.deletedAt === null).map((p) => p.id));
  const seen = new Set(s.calls.map((c) => c.key).filter(Boolean));
  const calls = [...s.calls];
  for (const r of b.calls) {
    if (seen.has(r.key) || !alive.has(r.personId)) continue;
    seen.add(r.key);
    calls.push(create<CallLog>({ personId: r.personId, at: r.at, source: 'auto', app: r.app, durationSec: Math.round(r.durationSec), key: r.key, ...(r.video ? { video: true } : {}), ...(r.dir ? { dir: r.dir } : {}) }, at));
  }
  const texts = [...(s.texts ?? [])];
  const tSeen = new Set(texts.map((t) => t.key));
  for (const r of [...b.texts].sort((x, y) => x.at - y.at)) {
    if (tSeen.has(r.key) || !alive.has(r.personId)) continue;
    tSeen.add(r.key);
    const i = texts.findIndex((t) => t.deletedAt === null && t.personId === r.personId && t.app === r.app && Math.abs(r.at - t.at) <= TEXT_BURST_MS);
    if (i >= 0) {
      const t = texts[i];
      texts[i] = { ...t, at: Math.max(t.at, r.at), count: t.count + 1, updatedAt: at };
    } else texts.push(create<TextLog>({ personId: r.personId, at: r.at, app: r.app, count: 1, key: r.key }, at));
  }
  const skips = [...new Set([...(s.suggestSkips ?? []), ...(b.skips ?? [])])];
  const byKey = new Map<string, Suggestion>();
  for (const g of [...(s.suggest ?? []), ...b.suggestions]) {
    const old = byKey.get(g.key);
    if (!old || g.at > old.at) byKey.set(g.key, g);
  }
  const suggest = [...byKey.values()]
    .filter((g) => !skips.includes(g.key) && !(b.drop ?? []).includes(g.key) && at - g.at <= SUGGEST_KEEP_MS)
    .sort((x, y) => y.at - x.at)
    .slice(0, 10);
  const track = { ...TRACK_OFF, ...s.track, ...(b.callsSync ? { callsSync: b.callsSync } : {}), ...(b.smsSync ? { smsSync: b.smsSync } : {}) };
  return { calls, texts, suggest, suggestSkips: skips, track };
}

/**
 * The switches as they were before builds that forgot them on every launch, or null when there is
 * nothing to bring back. Android grants these three only through the switches, and calls already
 * read from this phone show that they were in use. Someone who has set a switch since is left
 * alone, and so is a phone whose data was erased: it has no such calls.
 */
export function lostTrack(s: Pick<SquadData, 'track' | 'calls'>, granted: { callLog: boolean; sms: boolean; listener: boolean }): Partial<Track> | null {
  if (s.track !== undefined || !s.calls.some((c) => c.source === 'auto')) return null;
  if (!granted.callLog && !granted.sms && !granted.listener) return null;
  return { calls: granted.callLog, texts: granted.sms, apps: granted.listener };
}

/** Live texts from one person, newest first. */
export const textsOf = (s: Pick<SquadData, 'texts'>, personId: string): TextLog[] =>
  (s.texts ?? []).filter((t) => t.personId === personId && t.deletedAt === null).sort((a, b) => b.at - a.at);

/** Live (not deleted) people, in the order they were added. */
export const livePeople = (s: Pick<SquadData, 'people'>): Person[] => live(s.people);

/** One live person, or undefined when the id is missing or deleted. */
export const findPerson = (s: Pick<SquadData, 'people'>, id: string | undefined): Person | undefined =>
  id ? s.people.find((p) => p.id === id && p.deletedAt === null) : undefined;

export { newId };

/** One live person by id. Undefined when missing or deleted. */
export const usePerson = (id: string | undefined): Person | undefined => useSquad((s) => findPerson(s, id));

/** Talking points not yet talked about, oldest first. */
export const openTalk = (p: Pick<Person, 'talk'>): TalkPoint[] => (p.talk ?? []).filter((t) => t.doneAt === undefined);

/** Talking points already talked about, newest first. */
export const finishedTalk = (p: Pick<Person, 'talk'>): TalkPoint[] => (p.talk ?? []).filter((t) => t.doneAt !== undefined).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
