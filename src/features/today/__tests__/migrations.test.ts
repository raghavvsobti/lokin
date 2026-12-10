/* The real upgrade path for the Today group's stores: the central sample drop, then each store's v1 to v2 step. */
import { dropLegacySeed } from '@/lib/legacy-seeds';
import type { Raw } from '@/lib/deep';
import { migrateAlarmsV1 } from '@/features/alarms/legacy';
import { migrateTasksV1 } from '@/features/tasks/legacy';
import { migrateTodayV1 } from '@/features/today/store';

const fs = require('fs') as { readFileSync(p: string, e: 'utf8'): string };
const fixture = (n: string): Raw => JSON.parse(fs.readFileSync(`${__dirname}/../../../../test/fixtures/v1-seeds/${n}.json`, 'utf8')) as Raw;
const ctx = { now: 1_796_000_000_000, dropSeed: <T,>(l: T[]) => l };
const run = (name: string, step: (o: Raw, c: typeof ctx) => Raw, data: Raw) => step(dropLegacySeed(name, JSON.parse(JSON.stringify(data)) as Raw), ctx) as Record<string, unknown>;

describe('today v1 to v2', () => {
  it('FOUND-Store-08 today: a Sick mode set in v1 survives with its end day', () => {
    const v1 = { ...fixture('today'), mode: 'Sick', modeEnd: 'In 3 days', modeUntil: '2026-12-11', modeDays: { '2026-12-09': 'Sick', '2026-12-10': 'Sick', '2026-12-11': 'Sick' } };
    const out = run('today', migrateTodayV1, v1);
    expect(out.mode).toBe('Sick');
    expect(out.modeUntil).toBe('2026-12-11');
    expect(out.modeDays).toEqual(v1.modeDays);
  });
  it('FOUND-Store-08 today: the untouched sample creates nothing', () => {
    const out = run('today', migrateTodayV1, fixture('today'));
    expect(out.modeDays ?? {}).toEqual({});
    expect(out.mode ?? 'Normal').toBe('Normal');
  });
});

describe('tasks v1 to v2', () => {
  it('FOUND-Store-08 tasks: every user row keeps its id, reminders and todos alike', () => {
    const v1 = fixture('tasks') as { todos: Raw[]; reminders: Raw[] };
    const mine = { ...v1, todos: [...v1.todos, { ...v1.todos[1], id: 't-mine', title: 'Pay rent' }], reminders: [...v1.reminders, { ...v1.reminders[0], id: 'r-mine', title: 'Bins', photo: 'file:///cache/x.jpg' }] };
    const out = run('tasks', migrateTasksV1, mine) as { todos: { id: string }[]; reminders: { id: string; photo?: unknown; photoUri?: string }[] };
    expect(out.todos.map((t) => t.id)).toEqual(['t-mine']);
    expect(out.reminders.map((r) => r.id)).toEqual(['r-mine']);
    // A v1 photo was a picker cache path, not a stored file: it is kept as text, never as a MediaRef.
    expect(out.reminders[0].photo).toBeUndefined();
    expect(out.reminders[0].photoUri).toBe('file:///cache/x.jpg');
  });
});

describe('alarms v1 to v2', () => {
  it('TODAY-Alarms-28 the birthday alarm leaves, its switch kept; a changed recap time is handed to the recap', () => {
    const v1 = fixture('alarms') as { alarms: Raw[] };
    const alarms = v1.alarms.map((a) => (a.id === 'bday' ? { ...a, on: false } : a.id === 'recap' ? { ...a, minutes: 1140 } : a));
    const out = run('alarms', migrateAlarmsV1, { alarms }) as { alarms: unknown[]; legacyWish: boolean | null; legacyRecapMin: number | null };
    expect(out.alarms).toEqual([]);
    expect(out.legacyWish).toBe(false);
    expect(out.legacyRecapMin).toBe(1140);
  });
  it('FOUND-Store-08 alarms: a user alarm keeps its id and the untouched sample creates nothing', () => {
    const v1 = fixture('alarms') as { alarms: Raw[] };
    const out = run('alarms', migrateAlarmsV1, { alarms: [...v1.alarms, { ...v1.alarms[0], id: 'a-mine', label: 'Pills', habitId: undefined }] }) as { alarms: { id: string }[]; legacyWish: unknown; legacyRecapMin: unknown };
    expect(out.alarms.map((a) => a.id)).toEqual(['a-mine']);
    expect(out.legacyWish).toBeNull();
    expect(out.legacyRecapMin).toBeNull();
  });
});
