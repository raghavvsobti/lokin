import '@/features';
import { useAlarms } from '@/features/alarms/store';
import { useCards } from '@/features/cards/store';
import { useHabits } from '@/features/habits/store';
import { useJournal } from '@/features/journal/store';
import { useLists } from '@/features/lists/store';
import { useNotes } from '@/features/notes/store';
import { useSquad } from '@/features/squad/store';
import { useTasks } from '@/features/tasks/store';
import { registry } from '@/lib/registry';
import type { StoreName } from '@/lib/store';
import { addDays, dayKey, now, weekday } from '@/lib/time';

import { AREAS, checkPatch, look, SEALED } from '../areas';
import { NUDGED, base64, history, send, stop, undoLast, useAiLive } from '../engine';
import { __resetKeys, keyProblem, loadKeys, pickKey, removeKey, saveKey, useAiKeys } from '../keys';
import { habitReports, insights } from '../patterns';
import { MOM_HOURS, momLine, nudgesAt, type MomDay } from '../mom';
import { planCheckins, planMom } from '../planner';
import { useCheckin } from '@/features/checkin/store';
import { systemPrompt } from '../prompt';
import { AiError, guess, listModels, MODELS, providerOf, PROVIDERS } from '../providers';
import { addSpend, byModel, money, priceOf, spendLine, tokens, total } from '../spend';
import { empty, useAi } from '../store';
import { typedSoFar } from '../typed';
import { nameVoices, spoken } from '../voice';
import { useMedicine } from '@/features/medicine/store';
import { useToday } from '@/features/today/store';
import { runTool, toolsFor, writesOf } from '../tools';

const mockAsk = jest.fn();
jest.mock('../providers', () => {
  const real = jest.requireActual('../providers');
  return { ...real, providerOf: (id: string, k: { key: string }) => (k.key === 'REAL' ? real.providerOf(id, k) : { id, model: 'm', ask: mockAsk }) };
});
const mockApi = mockAsk;

const yes = { photos: {}, hide: [] as string[], confirm: async () => true };
const run = (name: string, input: Record<string, unknown>, ctx: Partial<typeof yes> = {}) => runTool(name, input, { ...yes, ...ctx });
const reply = (text: string, calls: { id: string; name: string; input: Record<string, unknown> }[] = []) => ({ text, calls, raw: [{ t: text }] });

beforeEach(async () => {
  registry.resetAll();
  useAiLive.setState({ busy: false, doing: '', ask: null, undo: null });
  mockApi.mockReset();
  __resetKeys();
  await loadKeys();
  useAiKeys.setState({ loaded: true, keys: { claude: { key: 'K' } } });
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
    await run('add_reminder', { title: 'Call mom', date: '2026-12-25', time: '18:30', style: 'Notification' });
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

describe('AI-Jarvis ticking and logging by name', () => {
  it('AI-Jarvis-01 ticks a task by part of its name, and asks when two match', async () => {
    const { addTodo } = useTasks.getState();
    addTodo({ title: 'Call the bank' });
    addTodo({ title: 'Call the dentist' });
    expect((await run('tick', { kind: 'task', name: 'call' })).out).toMatch(/Several match/);
    expect((await run('tick', { kind: 'task', name: 'dentist' })).did).toBe('Finished: Call the dentist');
    expect((await run('tick', { kind: 'task', name: 'dentist' })).out).toMatch(/^Not done/);
    expect((await run('tick', { kind: 'task', name: 'Dentist', done: false })).did).toBe('Reopened: Call the dentist');
    await run('add_steps', { name: 'bank', steps: ['Find card', 'Dial'] });
    expect(useTasks.getState().todos.find((t) => t.title === 'Call the bank')!.steps.map((x) => x.title)).toEqual(['Find card', 'Dial']);
  });

  it('AI-Jarvis-02 ticks several shopping items in one go and says which were not there', async () => {
    await run('add_shopping', { items: [{ name: 'Milk' }, { name: 'Brown bread' }] });
    const r = await run('tick_shopping', { names: ['milk', 'bread', 'ghee'] });
    expect(r.did).toBe('Bought: Milk, Brown bread');
    expect(r.out).toContain('ghee');
    expect(useLists.getState().shop.every((x) => x.done)).toBe(true);
    expect((await run('tick_shopping', { names: ['milk'] })).out).toMatch(/^Not done/);
  });

  it('AI-Jarvis-03 sets a day mode, logs a dose that was taken and a coffee', async () => {
    expect((await run('set_mode', { mode: 'sick' })).did).toBe('Sick mode for today');
    expect(useToday.getState().mode).toBe('Sick');
    expect((await run('set_mode', { mode: 'Party' })).out).toMatch(/^Not done/);
    registry.seedAll(now());
    const med = useMedicine.getState().meds[0]!;
    const before = useMedicine.getState().doses.length;
    expect((await run('log_medicine', { medicine: med.name })).did).toBe(`Took: ${med.name}`);
    expect(useMedicine.getState().doses).toHaveLength(before + 1);
    expect((await run('log_coffee', {})).did).toBe('Coffee logged');
  });

  it('AI-Jarvis-04 a spoken answer is asked to be short, a typed one is not', () => {
    const p = (spoken_: boolean) => systemPrompt({ at: now(), name: '', ai: empty(), spoken: spoken_ });
    expect(p(true)).toContain('read out loud');
    expect(p(false)).not.toContain('read out loud');
  });
});

describe('AI-Spend tokens and money', () => {
  it('AI-Spend-01 every answer is counted, by day and model', async () => {
    mockApi.mockResolvedValueOnce({ ...reply('', [{ id: 'c', name: 'log_water', input: { ml: 200 } }]), usage: { in: 1000, out: 50 } }).mockResolvedValueOnce({ ...reply('ok'), usage: { in: 1200, out: 20 } });
    await send('water');
    expect(useAi.getState().spend).toEqual([{ day: dayKey(), model: 'm', in: 2200, out: 70, calls: 2 }]);
  });

  it('AI-Spend-02 money uses list prices, and says so when a model has none', () => {
    const list = addSpend(addSpend([], '2026-12-22', 'claude-sonnet-5-6', 1_000_000, 100_000), '2026-12-21', 'mystery-1', 500, 500);
    expect(total(list, '2026-12-22')).toMatchObject({ in: 1_000_000, out: 100_000, calls: 1, usd: 3, unpriced: 0 });
    expect(money(total(list))).toBe('about $3.00, plus a model with no known price');
    expect(money(total(list, '2026-12-22'))).toBe('about $3.00');
    expect(spendLine(total([]))).toBe('Nothing yet');
    expect(money(total(addSpend([], 'd', 'claude-haiku-5-5', 5000, 100)))).toBe('under $0.01');
    expect(money(total(addSpend([], 'd', 'mystery-1', 5, 5)))).toBe('no price known');
    expect(byModel(list).map((m) => m.model)).toEqual(['claude-sonnet-5-6', 'mystery-1']);
    expect([tokens(950), tokens(12_400), tokens(250_000), tokens(1_230_000)]).toEqual(['950', '12.4k', '250k', '1.23M']);
    expect(priceOf('gemini-3.8-flash')).toEqual({ in: 0.75, out: 3.75 });
    for (const m of [...MODELS.claude]) expect(priceOf(m.id)).not.toBeNull();
  });

  it('AI-Spend-03 the tally is not sent to the model and survives a cleared chat', () => {
    useAi.getState().addSpend('m', 10, 10);
    useAi.getState().clearChat();
    expect(useAi.getState().spend).toHaveLength(1);
    expect(look('ai', { hide: [] })).toMatch(/^No area/);
  });
});

describe('AI-Voice reading out loud', () => {
  it('AI-Voice-01 ticks, bullets, links and emoji are not read', () => {
    expect(spoken('✓ Done.\n- Milk\n- Eggs 🥚\nSee https://x.y/z **now**')).toBe('Done. Milk. Eggs. See a link now');
  });

  it('AI-Voice-02 phone voices get names a person can pick, offline first', () => {
    const named = nameVoices([{ id: 'en-in-x-b-network', lang: 'en-IN', net: true }, { id: 'en-in-x-a-local', lang: 'en-IN', net: false }, { id: 'hi-in-x-a', lang: 'hi-IN', net: false }, { id: 'fr', lang: 'fr-FR', net: false }]);
    expect(named.map((v) => [v.name, v.id])).toEqual([['Indian English 1', 'en-in-x-a-local'], ['Indian English 2', 'en-in-x-b-network'], ['Hindi', 'hi-in-x-a']]);
  });
});

describe('AI-Turn one message', () => {
  it('AI-Turn-01 runs what the model asks, sends the results back with its own turn untouched, and can undo it all', async () => {
    mockApi.mockResolvedValueOnce(reply('On it.', [{ id: 'c1', name: 'add_task', input: { title: 'Milk' } }, { id: 'c2', name: 'log_water', input: { ml: 250 } }])).mockResolvedValueOnce(reply('Done, both.'));
    await send('add milk and log a glass');
    const second = mockApi.mock.calls[1]![0] as { messages: { role: string; raw?: unknown; results?: { id: string }[] }[] };
    expect(second.messages.at(-2)).toEqual({ role: 'assistant', raw: [{ t: 'On it.' }] });
    expect(second.messages.at(-1)!.results!.map((r) => r.id)).toEqual(['c1', 'c2']);
    expect(useAi.getState().msgs.at(-1)).toMatchObject({ role: 'ai', text: 'Done, both.', did: ['Task: Milk', 'Water: 250 ml'] });
    expect(undoLast()).toBe(true);
    expect(useTasks.getState().todos).toHaveLength(0);
  });

  it('AI-Turn-07 the prompt and tools stay word for word the same through a turn, even after a change', async () => {
    mockApi.mockResolvedValueOnce(reply('', [{ id: 'c1', name: 'add_task', input: { title: 'Milk', due: dayKey() } }])).mockResolvedValueOnce(reply('ok'));
    await send('add milk for today');
    const [first, second] = mockApi.mock.calls.map((c) => c[0] as { system: string; tools: unknown });
    expect(useTasks.getState().todos).toHaveLength(1);
    expect(second!.system).toBe(first!.system);
    expect(second!.tools).toEqual(first!.tools);
  });

  it('AI-Turn-08 a line the app sends for the person is kept for the model and marked hidden', async () => {
    mockApi.mockResolvedValueOnce(reply('Paani piya?'));
    await send('Check in on me.', [], { hidden: true });
    expect(useAi.getState().msgs.map((m) => [m.role, m.hidden === true])).toEqual([['user', true], ['ai', false]]);
    expect(history(useAi.getState().msgs)[0]).toEqual({ role: 'user', text: 'Check in on me.' });
  });

  it('AI-Turn-09 a nudge is Flick speaking first: said once a day, and the model is told nobody asked', async () => {
    const first = useAi.getState().nudge('Paani pee le.');
    expect(first).toMatchObject({ role: 'ai', text: 'Paani pee le.', nudge: true });
    expect(useAi.getState().nudge('Paani pee le.')).toBeNull();
    expect(mockApi).not.toHaveBeenCalled();
    expect(history(useAi.getState().msgs)).toEqual([{ role: 'user', text: NUDGED }, { role: 'assistant', text: 'Paani pee le.' }]);
    mockApi.mockResolvedValueOnce(reply('Shabaash.'));
    await send('pee liya');
    const wire = (mockApi.mock.calls[0]![0] as { messages: { role: string; text?: string }[] }).messages;
    expect(wire.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
    expect(useAi.getState().msgs.some((m) => m.text === NUDGED)).toBe(false);
    useAi.setState({ msgs: useAi.getState().msgs.map((m) => (m.nudge ? { ...m, createdAt: m.createdAt - 2 * 86_400_000 } : m)) });
    useAi.getState().nudge('Gym chale jana.');
    expect(useAi.getState().msgs.filter((m) => m.nudge).map((m) => m.text)).toEqual(['Gym chale jana.']);
  });

  it('AI-Turn-10 every ping carries its own words for the chat', () => {
    const on = { ai: { ...empty(), consent: true } };
    const reqs = [...planCheckins(on, now()), ...planMom(on, now())];
    expect(reqs.length).toBeGreaterThan(10);
    for (const r of reqs) expect(r.params).toMatchObject({ say: r.body });
  });

  it('AI-Turn-11 a reminder waits on screen for notification or alarm, and stopping makes none', async () => {
    const call = reply('', [{ id: 'c', name: 'add_reminder', input: { title: 'Bank', date: addDays(dayKey(), 1), time: '10:00' } }]);
    mockApi.mockResolvedValueOnce(call).mockResolvedValueOnce(reply('Done.'));
    const turn = send('remind me about the bank tomorrow at 10');
    await new Promise((r) => { setTimeout(r, 20); });
    expect(useAiLive.getState().ask).toMatchObject({ options: ['Notification', 'Alarm'] });
    useAiLive.getState().ask!.pick!('Alarm');
    await turn;
    expect(useTasks.getState().reminders.map((r) => [r.title, r.style])).toEqual([['Bank', 'Alarm']]);
    mockApi.mockResolvedValueOnce(call);
    const second = send('again');
    await new Promise((r) => { setTimeout(r, 20); });
    stop();
    await second;
    expect(useTasks.getState().reminders).toHaveLength(1);
    expect(useAiLive.getState()).toMatchObject({ ask: null, busy: false });
  });

  it('AI-Turn-02 undo refuses when the person changed something there since', async () => {
    mockApi.mockResolvedValueOnce(reply('', [{ id: 'c', name: 'add_task', input: { title: 'Milk' } }])).mockResolvedValueOnce(reply('ok'));
    await send('milk');
    useTasks.getState().addTodo({ title: 'Mine' });
    expect(undoLast()).toBe(false);
    expect(useTasks.getState().todos.map((t) => t.title).sort()).toEqual(['Milk', 'Mine']);
  });

  it('AI-Turn-03 an error is said in words, and is not sent as history later', async () => {
    mockApi.mockRejectedValueOnce(new AiError(401));
    await send('hi');
    expect(useAi.getState().msgs.at(-1)).toMatchObject({ failed: true });
    expect(useAi.getState().msgs.at(-1)!.text).toContain('refused');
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

describe('AI-Typed an answer is written out', () => {
  it('AI-Typed-01 grows by whole words and always ends, a long answer in about four seconds', () => {
    const text = 'Gym ho gaya, ab paani pee le.';
    expect(typedSoFar(text, 0)).toBe('Gym');
    expect(typedSoFar(text, 3)).toBe('Gym ho');
    expect(typedSoFar(text, 100)).toBe(text);
    const long = 'word '.repeat(600).trim();
    let ticks = 0;
    while (typedSoFar(long, ticks) !== long) ticks++;
    expect(ticks * 30).toBeLessThanOrEqual(4200);
  });
});

describe('AI-Mom a nudge every hour', () => {
  const day = (p: Partial<MomDay> = {}): MomDay => ({ water: null, habits: [], gym: null, meals: [], asks: [], dueToday: 0, ...p });

  it('AI-Mom-01 says what is missing, scolds only after hours of waiting, and soft never scolds', () => {
    const d = day({ water: { goal: 3000, drunk: 200 } });
    expect(momLine(d, 11, { hi: true, heat: 'Straight' })).toBe('Paani pee le. Abhi tak 200 of 3000 ml hua hai.');
    expect(momLine(d, 18, { hi: true, heat: 'Straight' })).toContain('Main pooch nahi rahi');
    expect(momLine(d, 18, { hi: false, heat: 'Soft' })).toBe('Drink some water. 200 of 3000 ml so far.');
    expect(momLine(day({ gym: 'Push' }), 10, { hi: true, heat: 'Straight' })).toBe('Aaj Push day hai. Gym chale jana.');
  });

  it('AI-Mom-02 an hour with nothing missing is quiet, done things are not nagged, bedtime always comes', () => {
    expect(momLine(day(), 11, { hi: true, heat: 'Roast me' })).toBeNull();
    expect(momLine(day({ water: { goal: 3000, drunk: 3000 } }), 16, { hi: false, heat: 'Straight' })).toBeNull();
    expect(momLine(day(), 13, { hi: true, heat: 'Straight' })).toBe('Sab ho gaya abhi tak. Shabaash.');
    expect(momLine(day(), 22, { hi: true, heat: 'Soft' })).toContain('So ja ab');
    expect(nudgesAt(day({ water: { goal: 3000, drunk: 0 }, habits: [{ name: 'Read', time: 600 }] }), 15, ['water']).map((n) => n.id)).toEqual(['habit:Read']);
  });

  it('AI-Mom-03 every unanswered part of the daily check-in gets asked, once its hour has come', () => {
    const d = day({ meals: [{ meal: 'breakfast', from: 600 }, { meal: 'dinner', from: 1260 }], asks: [{ q: 'drinks', from: 540 }, { q: 'meds', from: 720 }, { q: 'groom', from: 1080 }] });
    expect(nudgesAt(d, 9).map((n) => n.id)).toEqual(['ask:drinks']);
    expect(nudgesAt(d, 13).map((n) => n.id).sort()).toEqual(['ask:drinks', 'ask:meds', 'meal:breakfast']);
    expect(nudgesAt(d, 21).map((n) => n.id)).toEqual(expect.arrayContaining(['ask:groom', 'meal:dinner']));
    expect(nudgesAt(d, 13, ['medicine']).map((n) => n.id)).not.toContain('ask:meds');
  });

  it('AI-Mom-04 planned on the hour for the rest of today, a plain line on other days, off when switched off', () => {
    const at = now();
    const on = { ai: { ...empty(), consent: true, lang: 'Hinglish' as const } };
    expect(planMom({ ai: empty() }, at)).toEqual([]);
    expect(planMom({ ai: { ...on.ai, hourly: false } }, at)).toEqual([]);
    const reqs = planMom(on, at, () => day({ gym: 'Legs' }));
    expect(reqs.filter((r) => r.when.type === 'daily')).toHaveLength(MOM_HOURS.length);
    const today = reqs.filter((r) => r.when.type === 'once');
    for (const r of today) { expect((r.when as { at: number }).at).toBeGreaterThan(at); expect(r.kind).toBe('coach'); expect(r.body.length).toBeGreaterThan(5); }
    expect(new Set(reqs.map((r) => r.key)).size).toBe(reqs.length);
  });

  it('AI-Mom-05 it sees what the check-in misses and writes the answers down', async () => {
    useCheckin.setState({ on: true, days: [] });
    expect(systemPrompt({ at: now(), name: '', ai: empty() })).toMatch(/Daily check-in, not answered yet today: .*drinks last night/);
    expect(systemPrompt({ at: now(), name: '', ai: { ...empty(), hide: ['checkin'] } })).not.toContain('not answered yet today');
    const r = await run('log_checkin', { meal: 'lunch', what: 'Dal chawal', food: 'healthy', drinks: 'None', groom: [] });
    expect(r.did).toBe('Check-in: lunch: Dal chawal, drinks last night: none, no haircut or trim');
    const d = useCheckin.getState().days.find((x) => x.day === dayKey())!;
    expect(d).toMatchObject({ drinks: 'None', groom: [], meals: { lunch: { what: 'Dal chawal', food: 'Healthy', skipped: false } } });
    expect((await run('log_checkin', { meal: 'dinner' })).out).toMatch(/^Not done/);
    expect((await run('log_checkin', {})).out).toMatch(/^Not done/);
    expect(systemPrompt({ at: now(), name: '', ai: empty() })).not.toMatch(/not answered yet today: [^.]*drinks last night/);
  });
});

describe('AI-Key each person brings their own', () => {
  const store = jest.requireMock('expo-secure-store') as { getItemAsync: (k: string) => Promise<string | null> };

  it('AI-Key-01 a key is tried first, then kept in the keystore only', async () => {
    useAiKeys.setState({ loaded: true, keys: {} });
    mockApi.mockResolvedValueOnce(reply('ok'));
    await saveKey('gemini', { key: ' SECRETKEY ' });
    expect(await store.getItemAsync('lokin.ai.keys')).toContain('SECRETKEY');
    expect(useAi.getState().provider).toBe('gemini');
    expect(JSON.stringify(registry.snapshotAll())).not.toContain('SECRETKEY');
    expect(systemPrompt({ at: now(), name: '', ai: useAi.getState() })).not.toContain('SECRETKEY');
    await removeKey('gemini');
    expect(await store.getItemAsync('lokin.ai.keys')).toBeNull();
  });

  it('AI-Key-02 a refused key is not saved', async () => {
    useAiKeys.setState({ loaded: true, keys: {} });
    mockApi.mockRejectedValueOnce(new AiError(401));
    await expect(saveKey('claude', { key: 'BAD' })).rejects.toMatchObject({ status: 401 });
    expect(useAiKeys.getState().keys).toEqual({});
  });

  it('AI-Key-03 the picked key answers, else the first there is', () => {
    const both = { claude: { key: 'a' }, gemini: { key: 'b' } };
    expect([pickKey(both, 'gemini'), pickKey(both, null), pickKey({ gemini: { key: 'b' } }, 'claude'), pickKey({}, 'claude')]).toEqual(['gemini', 'claude', 'gemini', null]);
    expect([guess('sk-ant-abc'), guess('AIzaX'), guess('sk-x')]).toEqual(['claude', 'gemini', null]);
  });

  it('AI-Key-04 typed keys are checked, and another service needs a model and https', () => {
    expect(keyProblem('claude', { key: '' })).toBeTruthy();
    expect(keyProblem('claude', { key: 'a b' })).toBeTruthy();
    expect(keyProblem('claude', { key: 'ab' })).toBeNull();
    expect(keyProblem('openai', { key: 'ab' })).toBeTruthy();
    expect(keyProblem('openai', { key: 'ab', model: 'm', base: 'http://x.y' })).toBeTruthy();
    expect(keyProblem('openai', { key: 'ab', model: 'm', base: 'https://x.y/v1' })).toBeNull();
  });

  it('AI-Key-06 erasing the app forgets the key held in memory', () => {
    useAi.getState().setPrefs({ consent: true });
    expect(useAiKeys.getState().keys.claude).toBeTruthy();
    registry.resetAll();
    expect(useAiKeys.getState().keys).toEqual({});
  });

  it('AI-Key-05 with no key nothing is sent', async () => {
    useAiKeys.setState({ loaded: true, keys: {} });
    await send('hi');
    expect(mockApi).not.toHaveBeenCalled();
    expect(useAi.getState().msgs.at(-1)!.failed).toBe(true);
  });
});

describe('AI-Wire what each service is sent', () => {
  const ask = { system: 'be kind', messages: [{ role: 'user' as const, text: 'hi', images: [{ mime: 'image/jpeg', data: 'QUJD' }] }], tools: [{ name: 'add_task', description: 'Add', schema: { type: 'object' } }] };
  const calls: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  const old = globalThis.fetch;
  const answer = (out: unknown, status = 200) => {
    calls.length = 0;
    globalThis.fetch = (async (url: string, init: { headers: Record<string, string>; body: string }) => { calls.push({ url, headers: init.headers, body: init.body ? JSON.parse(init.body) : {} }); return { ok: status < 400, status, json: async () => out }; }) as never;
  };
  afterEach(() => { globalThis.fetch = old; });
  const back = (raw: unknown, id: string) => ({ ...ask, messages: [...ask.messages, { role: 'assistant' as const, raw }, { role: 'tool' as const, results: [{ id, name: 'add_task', output: 'ok' }] }] });

  it('AI-Wire-01 Claude: its own turn goes back untouched, thinking included', async () => {
    const content = [{ type: 'thinking', thinking: 'x', signature: 'sig' }, { type: 'text', text: 'Done.' }, { type: 'tool_use', id: 't1', name: 'add_task', input: { title: 'Milk' } }];
    answer({ content, usage: { input_tokens: 100, cache_read_input_tokens: 20, output_tokens: 30 } });
    const p = providerOf('claude', { key: 'REAL' });
    const out = await p.ask(ask);
    expect(out).toEqual({ text: 'Done.', calls: [{ id: 't1', name: 'add_task', input: { title: 'Milk' } }], raw: content, usage: { in: 120, out: 30 } });
    expect(calls[0]).toMatchObject({ url: 'https://api.anthropic.com/v1/messages', headers: { 'x-api-key': 'REAL' }, body: { model: 'claude-haiku-5-5', system: 'be kind' } });
    await p.ask(back(out.raw, 't1'));
    expect((calls[1]!.body.messages as unknown[]).slice(1)).toEqual([{ role: 'assistant', content }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] }]);
  });

  it('AI-Wire-02 Gemini: the thought signature survives, thoughts are hidden, and the key is not in the address', async () => {
    const parts = [{ text: 'hmm', thought: true }, { text: 'Adding.' }, { functionCall: { name: 'add_task', args: { title: 'Milk' } }, thoughtSignature: 'SIG' }];
    answer({ candidates: [{ content: { role: 'model', parts } }], usageMetadata: { promptTokenCount: 50, candidatesTokenCount: 5, thoughtsTokenCount: 7 } });
    const p = providerOf('gemini', { key: 'REAL' });
    const out = await p.ask(ask);
    expect(out).toMatchObject({ text: 'Adding.', calls: [{ id: 'local-2', name: 'add_task' }], usage: { in: 50, out: 12 } });
    expect(calls[0]!.url).not.toContain('REAL');
    await p.ask(back(out.raw, 'local-2'));
    expect((calls[1]!.body.contents as unknown[]).slice(1)).toEqual([{ role: 'model', parts }, { role: 'user', parts: [{ functionResponse: { name: 'add_task', response: { result: 'ok' } } }] }]);
  });

  it('AI-Wire-03 another service: its address and model, and broken arguments become an empty input', async () => {
    const message = { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'add_task', arguments: '{bad' } }] };
    answer({ choices: [{ message }] });
    expect(await providerOf('openai', { key: 'REAL', model: 'm', base: 'https://home.test/v1/' }).ask(ask)).toEqual({ text: '', calls: [{ id: 'c1', name: 'add_task', input: {} }], raw: message, usage: { in: 0, out: 0 } });
    expect(calls[0]).toMatchObject({ url: 'https://home.test/v1/chat/completions', body: { model: 'm' } });
  });

  it('AI-Wire-05 the model lists keep chat models only, and the usual model is one of the choices', async () => {
    answer({ models: [{ name: 'models/gemini-9-flash', displayName: 'Gemini 9 Flash', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-9-flash-image', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-9-vec', supportedGenerationMethods: ['embedContent'] }] });
    expect(await listModels('gemini', { key: 'REAL' })).toEqual([{ id: 'gemini-9-flash', name: 'Gemini 9 Flash' }]);
    expect(calls[0]!.url).not.toContain('REAL');
    for (const p of PROVIDERS.filter((x) => x.model)) expect(MODELS[p.id].map((m) => m.id)).toContain(p.model);
  });

  it('AI-Wire-04 a refusal carries its status and reason', async () => {
    answer({ error: { message: 'credit balance is too low' } }, 400);
    await expect(providerOf('claude', { key: 'REAL' }).ask(ask)).rejects.toMatchObject({ status: 400, detail: 'credit balance is too low' });
  });
});
