import '@/features';
import { useAlarms } from '@/features/alarms/store';
import { useCards } from '@/features/cards/store';
import { useHabits } from '@/features/habits/store';
import { useJournal } from '@/features/journal/store';
import { useLists } from '@/features/lists/store';
import { useNotes } from '@/features/notes/store';
import { useSquad } from '@/features/squad/store';
import { useTasks } from '@/features/tasks/store';
import { api, ApiError } from '@/lib/cloud';
import { registry } from '@/lib/registry';
import type { StoreName } from '@/lib/store';
import { addDays, dayKey, now, weekday } from '@/lib/time';

import { AREAS, checkPatch, look, SEALED } from '../areas';
import { base64, history, send, stop, undoLast, useAiLive } from '../engine';
import { habitReports, insights } from '../patterns';
import { planCheckins } from '../planner';
import { systemPrompt } from '../prompt';
import { empty, useAi } from '../store';
import { runTool, toolsFor, writesOf } from '../tools';

jest.mock('@/lib/cloud', () => ({ ...jest.requireActual('@/lib/cloud'), api: jest.fn() }));
const mockApi = api as jest.Mock;

const yes = { photos: {}, hide: [] as string[], confirm: async () => true };
const run = (name: string, input: Record<string, unknown>, ctx: Partial<typeof yes> = {}) => runTool(name, input, { ...yes, ...ctx });
const reply = (text: string, calls: { id: string; name: string; input: Record<string, unknown> }[] = []) => ({ text, calls, raw: [{ t: text }], provider: 'claude', model: 'm' });

beforeEach(() => {
  registry.resetAll();
  useAiLive.setState({ busy: false, doing: '', ask: null, undo: null });
  mockApi.mockReset();
});

describe('AI-Areas what it may see', () => {
  it('AI-Areas-01 notes, vault, private and capsules are not areas, and nothing readable mentions a note', () => {
    registry.seedAll(now());
    for (const s of SEALED) expect(AREAS.map((a) => a.key as string)).not.toContain(s);
    useNotes.setState({ notes: [{ id: 'n', title: 'SECRETNOTE', body: 'SECRETNOTE' }] } as never);
    expect(systemPrompt({ at: now(), name: 'R', ai: empty() })).not.toContain('SECRETNOTE');
    for (const s of ['notes', 'vault', 'private', 'capsule']) expect(look(s, { hide: [] })).toMatch(/^No area/);
  });

  it('AI-Areas-02 every area and every editable list is real', () => {
    for (const a of AREAS) {
      const snap = registry.get(a.key)?.snapshot() as Record<string, unknown>;
      expect(snap).toBeTruthy();
      for (const l of a.edit) expect(Array.isArray(snap[l])).toBe(true);
    }
  });

  it('AI-Areas-03 phone numbers, handles and files stay on the phone', () => {
    registry.seedAll(now());
    useSquad.setState((s) => ({ people: s.people.map((p, i) => (i ? p : { ...p, phone: '+971501112223', insta: 'handle9' })) }));
    const out = look('squad', { hide: [], limit: 100 });
    expect(out).toContain(useSquad.getState().people[1]!.name);
    expect(out).not.toMatch(/971501112223|handle9/);
    expect(look('glow', { hide: [], limit: 100 })).not.toContain('contacts');
  });

  it('AI-Areas-04 an area switched off is gone from look, the prompt and the tools', () => {
    registry.seedAll(now());
    expect(look('journal', { hide: ['journal'] })).toMatch(/^No area/);
    const p = systemPrompt({ at: now(), name: '', ai: { ...empty(), hide: ['journal', 'habits'] } });
    expect(p).not.toContain('Mood this week');
    expect(p).not.toContain('Main streak');
    expect(toolsFor(['journal']).map((t) => t.name)).not.toContain('write_journal');
  });

  it('AI-Areas-05 deleted records are not shown and find narrows', () => {
    const { addShop, removeShop } = useLists.getState();
    const base = { aisle: 'Other', qty: 1, note: '' };
    removeShop(addShop({ name: 'Ghost', ...base }));
    addShop({ name: 'Milk', ...base });
    addShop({ name: 'Eggs', ...base });
    expect(look('lists', { hide: [] })).not.toContain('Ghost');
    const milk = look('lists', { hide: [], find: 'milk' });
    expect(milk).toContain('Milk');
    expect(milk).not.toContain('Eggs');
  });
});

describe('AI-Tools what it may do', () => {
  it('AI-Tools-01 adds a task, a reminder, shopping, an alarm with its own line and cards spread over days', async () => {
    expect((await run('add_task', { title: 'File tax', due: '2026-12-31', steps: ['Find papers'] })).did).toBe('Task: File tax, due 2026-12-31');
    await run('add_reminder', { title: 'Call mom', date: '2026-12-25', time: '18:30' });
    expect(useTasks.getState().reminders[0]).toMatchObject({ title: 'Call mom', time: 1110, repeat: 'Never', style: 'Notification' });
    await run('add_shopping', { items: [{ name: 'Milk', qty: 2 }, { name: 'Dahi', aisle: 'dairy' }] });
    expect(useLists.getState().shop.map((s) => [s.name, s.qty, s.aisle]).sort()).toEqual([['Dahi', 1, 'Dairy'], ['Milk', 2, 'Other']]);
    await run('add_alarm', { label: 'Gym', time: '06:10', days: [1, 3, 5], line: 'Bas darwaza paar kar' });
    expect(useAlarms.getState().alarms[0]).toMatchObject({ style: 'Alarm', timeMin: 370, days: [true, false, true, false, true, false, false], line: 'Bas darwaza paar kar' });
    await run('add_flash_cards', { deck: 'Spanish', cards: Array.from({ length: 12 }, (_, i) => ({ front: `f${i}`, back: 'b' })) });
    expect(useCards.getState().cards.filter((c) => c.dueDay === dayKey())).toHaveLength(10);
  });

  it('AI-Tools-02 bad input is refused with a reason and nothing is written', async () => {
    for (const [n, i] of [['add_task', {}], ['add_reminder', { title: 'x', date: '2026-02-31', time: '10:00' }], ['add_reminder', { title: 'x', date: '2026-12-25', time: '25:00' }], ['log_water', { ml: 9000 }], ['tick_habit', { habit: 'Nope' }], ['no_such', {}]] as const) {
      const r = await run(n, i as never);
      expect(r.did).toBeUndefined();
      expect(r.out).toMatch(/Not done|no tool/);
    }
    expect(useTasks.getState().todos).toHaveLength(0);
  });

  it('AI-Tools-03 ticking twice does not untick', async () => {
    await run('add_habit', { name: 'Read', time: '21:00' });
    expect((await run('tick_habit', { habit: 'read' })).did).toBe('Ticked: Read');
    expect((await run('tick_habit', { habit: 'Read' })).did).toBeUndefined();
    expect(useHabits.getState().ticks.filter((t) => t.deletedAt === null)).toHaveLength(1);
  });

  it('AI-Tools-04 journal text is added, never replaced', async () => {
    useJournal.getState().saveDay(dayKey(), { text: 'Mine.' });
    await run('write_journal', { text: 'More.', mood: 'Good' });
    expect(useJournal.getState().entries[0]).toMatchObject({ text: 'Mine.\n\nMore.', mood: 'Good' });
  });

  it('AI-Tools-05 a change checks names, types and allowed values', async () => {
    const id = useTasks.getState().addTodo({ title: 'Old' });
    const edit = (fields: Record<string, unknown>) => run('change_record', { area: 'tasks', list: 'todos', id, fields });
    expect((await edit({ title: 'New', due: '2026-12-30', priority: 'High' })).did).toContain('Changed Old');
    expect(useTasks.getState().todos[0]).toMatchObject({ title: 'New', due: '2026-12-30', priority: 'High' });
    for (const bad of [{ id: 'z' }, { priority: 'Urgent' }, { title: 5 }, { due: 'soon' }, { nope: 1 }, { deletedAt: 1 }, { steps: 'x' }, {}]) expect((await edit(bad)).out).toMatch(/^Not done/);
    expect((await edit({ due: null })).did).toBeTruthy();
    expect(useTasks.getState().todos[0]!.due).toBeNull();
    expect(checkPatch('alarms', 'alarms', { timeMin: 5 }, { timeMin: 1500 }).ok).toBe(false);
  });

  it('AI-Tools-06 medicine cannot be edited or deleted', async () => {
    registry.seedAll(now());
    const id = (registry.get('medicine' as StoreName)!.snapshot() as { meds: { id: string }[] }).meds[0]!.id;
    expect((await run('change_record', { area: 'medicine', list: 'meds', id, fields: { name: 'x' } })).out).toMatch(/cannot be edited/);
    expect((await run('delete_record', { area: 'medicine', list: 'meds', id })).out).toMatch(/cannot be edited/);
  });

  it('AI-Tools-07 deleting waits for a yes', async () => {
    const id = useLists.getState().addShop({ name: 'Milk', aisle: 'Dairy', qty: 1, note: '' });
    const asked: string[] = [];
    const del = (yes_: boolean) => run('delete_record', { area: 'lists', list: 'shop', id }, { confirm: async (...q: string[]) => { asked.push(q[0]!); return yes_; } } as never);
    expect((await del(false)).did).toBeUndefined();
    expect(useLists.getState().shop[0]!.deletedAt).toBeNull();
    expect((await del(true)).did).toBe('Deleted: Milk');
    expect(useLists.getState().shop[0]!.deletedAt).not.toBeNull();
    expect(asked[0]).toContain('Milk');
  });

  it('AI-Tools-08 every tool declares real stores and an object schema', () => {
    for (const t of toolsFor([])) {
      expect(t.name).toMatch(/^[a-z_]+$/);
      expect(t.schema.type).toBe('object');
      expect(t.description.length).toBeLessThan(4000);
      for (const s of writesOf(t.name, {})) expect(registry.has(s)).toBe(true);
    }
    expect(toolsFor([]).length).toBeLessThanOrEqual(60);
  });
});

describe('AI-Turn one message', () => {
  it('AI-Turn-01 runs what the model asks, sends the results back with its own turn untouched, and can undo it all', async () => {
    mockApi.mockResolvedValueOnce(reply('On it.', [{ id: 'c1', name: 'add_task', input: { title: 'Milk' } }, { id: 'c2', name: 'log_water', input: { ml: 250 } }])).mockResolvedValueOnce(reply('Done, both.'));
    await send('add milk and log a glass');
    const second = mockApi.mock.calls[1]![2] as { messages: { role: string; raw?: unknown; results?: { id: string }[] }[] };
    expect(second.messages.at(-2)).toEqual({ role: 'assistant', raw: [{ t: 'On it.' }] });
    expect(second.messages.at(-1)!.results!.map((r) => r.id)).toEqual(['c1', 'c2']);
    expect(useAi.getState().msgs.at(-1)).toMatchObject({ role: 'ai', text: 'Done, both.', did: ['Task: Milk', 'Water: 250 ml'] });
    expect(undoLast()).toBe(true);
    expect(useTasks.getState().todos).toHaveLength(0);
  });

  it('AI-Turn-02 undo refuses when the person changed something there since', async () => {
    mockApi.mockResolvedValueOnce(reply('', [{ id: 'c', name: 'add_task', input: { title: 'Milk' } }])).mockResolvedValueOnce(reply('ok'));
    await send('milk');
    useTasks.getState().addTodo({ title: 'Mine' });
    expect(undoLast()).toBe(false);
    expect(useTasks.getState().todos.map((t) => t.title).sort()).toEqual(['Milk', 'Mine']);
  });

  it('AI-Turn-03 an error is said in words, and is not sent as history later', async () => {
    mockApi.mockRejectedValueOnce(new ApiError(401, 'unauthorized', 'x'));
    await send('hi');
    expect(useAi.getState().msgs.at(-1)).toMatchObject({ failed: true });
    expect(useAi.getState().msgs.at(-1)!.text).toContain('Sign in');
    expect(history(useAi.getState().msgs)).toEqual([{ role: 'user', text: 'hi' }]);
    expect(useAiLive.getState().busy).toBe(false);
  });

  it('AI-Turn-04 Stop answers an open question with no and leaves the record', async () => {
    const id = useLists.getState().addShop({ name: 'Milk', aisle: 'Dairy', qty: 1, note: '' });
    mockApi.mockResolvedValueOnce(reply('', [{ id: 'c', name: 'delete_record', input: { area: 'lists', list: 'shop', id } }]));
    const going = send('delete milk');
    await new Promise((r) => { const off = useAiLive.subscribe((s) => { if (s.ask) { off(); r(null); } }); });
    stop();
    await going;
    expect(useLists.getState().shop[0]!.deletedAt).toBeNull();
    expect(useAiLive.getState()).toMatchObject({ busy: false, ask: null });
    expect(mockApi).toHaveBeenCalledTimes(1);
  });

  it('AI-Turn-05 a model that never stops is stopped', async () => {
    mockApi.mockResolvedValue(reply('', [{ id: 'c', name: 'look', input: { area: 'tasks' } }]));
    await send('loop');
    expect(mockApi).toHaveBeenCalledTimes(8);
    expect(useAi.getState().msgs.at(-1)!.text).toContain('too many steps');
  });

  it('AI-Turn-06 photo bytes are encoded right', () => {
    for (const [s, want] of [['', ''], ['a', 'YQ=='], ['ab', 'YWI='], ['abc', 'YWJj'], ['hello world', 'aGVsbG8gd29ybGQ=']] as const) expect(base64(Uint8Array.from(s, (c) => c.charCodeAt(0)))).toBe(want);
  });
});

describe('AI-Notice what stands out, with no model', () => {
  const today = dayKey();
  const habit = { id: 'g', name: 'Gym', time: 0, days: Array(7).fill(true) as boolean[], activeFrom: addDays(today, -60), archivedAt: null, deletedAt: null };
  const past = Array.from({ length: 28 }, (_, i) => addDays(today, -(i + 1)));

  it('AI-Notice-01 finds the weekday that breaks a habit', () => {
    const weak = weekday(addDays(today, -3));
    const ticks = past.filter((d) => weekday(d) !== weak).map((day) => ({ habitId: 'g', day, deletedAt: null }));
    expect(habitReports([habit], ticks, today)[0]).toMatchObject({ done: 12, planned: 14, weakDay: weak, doneToday: false });
  });

  it('AI-Notice-02 a new habit is not called slipping, and an empty app has nothing to say', () => {
    expect(habitReports([{ ...habit, activeFrom: today }], [], today)[0]).toMatchObject({ planned: 0, weakDay: null });
    expect(insights(now())).toEqual([]);
  });

  it('AI-Notice-03 two check-ins a day once agreed, none before, and hidden areas stay out of them', () => {
    const at = now();
    expect(planCheckins({ ai: empty() }, at)).toEqual([]);
    const note = [{ id: 'open', area: 'habits' as StoreName, en: 'Gym is still open today.', hi: 'Gym abhi bhi baaki hai.', ask: '' }];
    const reqs = planCheckins({ ai: { ...empty(), consent: true, lang: 'Hinglish' } }, at, () => note);
    expect(reqs.filter((r) => r.when.type === 'daily')).toHaveLength(2);
    for (const r of reqs.filter((x) => x.when.type === 'once')) expect(r.body).toBe('Gym abhi bhi baaki hai.');
    expect(planCheckins({ ai: { ...empty(), consent: true, checkins: false } }, at)).toEqual([]);
  });
});
