/* eslint-disable no-restricted-imports -- search reads every feature's records by design (like shell/export and shell/starters); it only ever reads. */
/**
 * Reads every store through its public hook (getState) and turns the live records into `Item`s.
 * Locked notes and a locked vault give nothing. One store failing to read never breaks the rest.
 */
import { useCalendar } from '@/features/calendar/store';
import { useCards } from '@/features/cards/store';
import { useGadgets } from '@/features/gadgets/store';
import { useGoals } from '@/features/goals/store';
import { useHabits } from '@/features/habits/store';
import { useJournal } from '@/features/journal/store';
import { useLists } from '@/features/lists/store';
import { useMedicine } from '@/features/medicine/store';
import { useNotes, type Block } from '@/features/notes/store';
import { usePlaces } from '@/features/places/store';
import { useSquad } from '@/features/squad/store';
import { useSupplies } from '@/features/supplies/store';
import { useTasks } from '@/features/tasks/store';
import { useVaultDocs } from '@/features/vault/docs';
import { useVaultLock } from '@/features/vault/lock';
import { useWardrobe } from '@/features/wardrobe/store';
import { useWords, wordInfo } from '@/features/words/store';
import { formatDay, formatTime } from '@/lib/format';
import { live } from '@/lib/record';
import { screenItems } from './screens';
import type { Item } from './logic';

const join = (...parts: (string | undefined | null | false)[]): string => parts.filter(Boolean).join(' ');
const dot = (...parts: (string | undefined | null | false)[]): string => parts.filter(Boolean).join(', ');
const one = (s: string, n = 80): string => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };

/** The searchable text of a note: paragraphs, checklist items and table cells. */
export function noteText(blocks: readonly Block[]): string {
  return blocks.map((b) => (b.type === 'text' ? b.text : b.type === 'check' ? b.items.map((i) => i.text).join(' ') : b.type === 'table' ? b.rows.flat().join(' ') : '')).filter(Boolean).join(' ');
}

type Make = () => Item[];

const people: Make = () => live(useSquad.getState().people).map((p) => ({
  key: `person:${p.id}`, kind: 'person', title: p.name, body: join(p.note, p.city, p.ideas, p.lastGift, p.sizes, p.insta), sub: dot(p.rel, p.city, p.note) || p.rel,
  icon: 'people', to: 'Person', params: { id: p.id }, at: p.updatedAt,
}));

const habits: Make = () => live(useHabits.getState().habits).map((h) => ({
  key: `habit:${h.id}`, kind: 'habit', title: h.name, sub: formatTime(h.time), icon: 'today', to: 'Habit', params: { id: h.id }, at: h.updatedAt,
}));

const tasks: Make = () => {
  const { todos, reminders } = useTasks.getState();
  return [
    ...live(todos).map((t): Item => ({
      key: `task:${t.id}`, kind: 'task', title: t.title, body: join(t.project, ...t.steps.map((s) => s.title)), sub: dot(t.doneAt ? 'Done' : 'Task', t.project, t.due ? formatDay(t.due, 'short') : ''),
      icon: 'tick', to: 'TodoEdit', params: { id: t.id }, at: t.updatedAt,
    })),
    ...live(reminders).map((r): Item => ({
      key: `reminder:${r.id}`, kind: 'task', title: r.title, body: join(r.note, r.from, r.person), sub: dot('Reminder', formatDay(r.date, 'short'), r.time === null ? '' : formatTime(r.time)),
      icon: 'bell', to: 'RemindEdit', params: { id: r.id }, at: r.updatedAt,
    })),
  ];
};

const notes: Make = () => live(useNotes.getState().notes)
  // A locked note never gives up its title or its text here.
  .filter((n) => n.binnedAt === null && !n.locked)
  .map((n) => {
    const text = noteText(n.blocks);
    return { key: `note:${n.id}`, kind: 'note', title: n.title || 'Untitled', body: join(text, n.tags.join(' ')), sub: one(text) || 'Empty note', icon: 'pen', to: 'NoteEdit', params: { id: n.id }, at: n.updatedAt } satisfies Item;
  });

const events: Make = () => live(useCalendar.getState().events).map((e) => ({
  key: `event:${e.id}`, kind: 'event', title: e.title, body: e.note, sub: dot(e.kind, formatDay(e.date, 'short'), e.time === null ? 'All day' : formatTime(e.time)),
  icon: 'cal', to: 'EventAdd', params: { id: e.id, day: e.date }, at: e.updatedAt,
}));

const medicines: Make = () => live(useMedicine.getState().meds).map((m) => ({
  key: `medicine:${m.id}`, kind: 'medicine', title: m.name, body: join(m.purpose, m.ingredients.join(' ')), sub: dot(m.dose, m.purpose),
  icon: 'pill', to: 'MedAdd', params: { id: m.id }, at: m.updatedAt,
}));

const gadgets: Make = () => live(useGadgets.getState().items).map((g) => ({
  key: `gadget:${g.id}`, kind: 'gadget', title: g.name, body: join(g.note, g.model, g.store, g.type), sub: dot(g.type, g.note),
  icon: 'laptop', to: 'GadgetItem', params: { id: g.id }, at: g.updatedAt,
}));

const supplies: Make = () => live(useSupplies.getState().items).map((s) => ({
  key: `supply:${s.id}`, kind: 'supply', title: s.name, body: s.kind, sub: dot(s.kind, s.seg), icon: 'bag', to: 'SupplyItem', params: { id: s.id }, at: s.updatedAt,
}));

const wardrobe: Make = () => live(useWardrobe.getState().items).map((c) => ({
  key: `cloth:${c.id}`, kind: 'cloth', title: c.name, body: join(c.color, c.brand, c.note, c.cat), sub: dot(c.cat, c.color, c.brand),
  icon: 'shirt', to: 'ClothItem', params: { id: c.id }, at: c.updatedAt,
}));

const lists: Make = () => {
  const s = useLists.getState();
  return [
    ...live(s.shop).map((i): Item => ({ key: `list:shop:${i.id}`, kind: 'list', title: i.name, body: join(i.note, i.aisle), sub: dot('Shopping', i.aisle, i.done ? 'Bought' : ''), icon: 'list', to: 'Lists', seg: 'Shopping', at: i.updatedAt })),
    ...live(s.wish).map((i): Item => ({ key: `list:wish:${i.id}`, kind: 'list', title: i.name, body: join(i.note, i.link), sub: dot('Wishlist', i.priority), icon: 'list', to: 'Lists', seg: 'Wishlist', at: i.updatedAt })),
    ...live(s.trips).flatMap((t): Item[] => [
      { key: `list:trip:${t.id}`, kind: 'list', title: t.place, sub: `Trip, ${formatDay(t.from, 'short')}`, icon: 'case', to: 'Packing', at: t.updatedAt },
      ...live(t.items).map((i): Item => ({ key: `list:pack:${t.id}:${i.id}`, kind: 'list', title: i.name, body: i.sub, sub: dot('Packing', t.place), icon: 'case', to: 'Packing', at: t.updatedAt })),
    ]),
  ];
};

const goals: Make = () => live(useGoals.getState().goals).map((g) => ({
  key: `goal:${g.id}`, kind: 'goal', title: g.name, body: g.nextStep, sub: dot(g.area, g.nextStep), icon: 'flag', to: 'GoalAdd', params: { id: g.id }, at: g.updatedAt,
}));

const cards: Make = () => {
  const s = useCards.getState();
  const decks = new Map(live(s.decks).map((d) => [d.id, d.name]));
  return live(s.cards).map((c) => ({
    key: `card:${c.id}`, kind: 'card', title: one(c.front, 60), body: c.back, sub: dot(decks.get(c.deckId), one(c.back, 50)), icon: 'clip', to: 'CardAdd', params: { id: c.id }, at: c.updatedAt,
  } satisfies Item));
};

const words: Make = () => {
  const bank = useWords.getState().bank;
  return live(bank).map((w) => {
    const info = wordInfo(w.word, bank);
    return { key: `word:${w.id}`, kind: 'word', title: w.word, body: info?.mean, sub: info?.mean ?? 'Saved word', icon: 'doc', to: 'Dictionary', at: w.updatedAt } satisfies Item;
  });
};

const journal: Make = () => live(useJournal.getState().entries).filter((e) => e.text.trim()).map((e) => ({
  key: `journal:${e.id}`, kind: 'journal', title: formatDay(e.day, 'long'), body: e.text, sub: one(e.text), icon: 'pen', to: 'Journal', params: { day: e.day }, at: e.updatedAt,
}));

/** Names only, and only while the vault is open. Locked, or not yet read: nothing. */
const vault: Make = () => {
  const lock = useVaultLock.getState();
  if (!lock.open || lock.awaitingResume) return [];
  return useVaultDocs.getState().docs.map((d) => ({ key: `vault:${d.id}`, kind: 'vault', title: d.name, sub: d.type, icon: 'lock', to: 'Vault', params: { doc: d.id }, at: d.updatedAt }));
};

const places: Make = () => usePlaces.getState().saved.map((p) => ({
  key: `place:${p.id}`, kind: 'place', title: p.label, body: p.address, sub: dot(p.kind, p.address), icon: 'pin', to: 'Map', at: 0,
}));

const MAKERS: readonly Make[] = [people, habits, tasks, notes, events, medicines, gadgets, supplies, wardrobe, lists, goals, cards, words, journal, vault, places];

/** Everything findable right now. */
/** `off` is the list of switched-off places; their screens are left out. */
export function collect(off: readonly string[] = []): Item[] {
  const out: Item[] = [...screenItems(off)];
  for (const make of MAKERS) {
    try {
      out.push(...make());
    } catch {
      // A store that cannot be read gives no results. The rest still search.
    }
  }
  return out as Item[];
}

