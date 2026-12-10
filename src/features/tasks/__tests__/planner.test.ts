/* The reminders planner (Today's `tasks` planner on the notify engine). */
import { expand } from '@/lib/notify';
import { atMin } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { planReminders } from '@/features/alarms/planners';
import type { Reminder, TasksData, Todo } from '../types';

const rem = (o: Partial<Reminder>): Reminder => ({
  id: 'r1', createdAt: 0, updatedAt: 0, deletedAt: null, title: 'Bins', from: '', trigger: 'Time', date: '2026-12-10', time: 19 * 60, place: '', person: '', repeat: 'Never',
  nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '', ...o,
});
const todo = (o: Partial<Todo>): Todo => ({
  id: 't1', createdAt: 0, updatedAt: 0, deletedAt: null, title: 'T', project: '', estimateMin: null, due: null, priority: 'Medium', main: false, steps: [], doneAt: null, reminderId: 'r1', noteId: null, order: 0, ...o,
});
const plan = (reminders: Reminder[], todos: Todo[] = []) => planReminders({ tasks: { reminders, todos } as TasksData }, Date.now());
const rings = (reminders: Reminder[], days = 40, todos: Todo[] = []) => plan(reminders, todos).flatMap((r) => expand(r, Date.now(), days)).map((o) => o.at);

beforeEach(() => useTestClock('2026-12-10T09:00'));

describe('reminders planner', () => {
  it('TODAY-RemindEdit-07 a 30 min nudge gives two rings: 18:30 and 19:00', () => {
    expect(rings([rem({ nudge: '30 min before' })]).sort()).toEqual([atMin('2026-12-10', 1110), atMin('2026-12-10', 1140)]);
  });
  it('TODAY-RemindEdit-06 a Silent reminder still rings, on the silent channel', () => {
    const [r] = plan([rem({ style: 'Silent' })]);
    expect(r.channel).toBe('silent');
    expect(r.kind).toBe('task');
  });
  it('TODAY-Tasks-03 ticking a one-off cancels it (no request left)', () => {
    expect(plan([rem({ doneOn: '2026-12-10' })])).toEqual([]);
  });
  it('TODAY-Tasks-04 a daily reminder ticked today skips today and keeps ringing from tomorrow', () => {
    const at = rings([rem({ repeat: 'Every day', date: '2026-12-01', doneOn: '2026-12-10' })], 3);
    expect(at).not.toContain(atMin('2026-12-10', 1140));
    expect(at).toContain(atMin('2026-12-11', 1140));
    expect(at).toContain(atMin('2026-12-12', 1140));
  });
  it('a weekly reminder that starts next week does not ring this week', () => {
    const at = rings([rem({ repeat: 'Every week', date: '2026-12-18' })], 30);
    expect(at[0]).toBe(atMin('2026-12-18', 1140));
    expect(at).toContain(atMin('2026-12-25', 1140));
  });
  it('TODAY-RemindEdit-08 monthly on the 31st rings on 28 February', () => {
    const at = rings([rem({ repeat: 'Every month', date: '2026-12-31' })], 400);
    expect(at).toEqual(expect.arrayContaining([atMin('2026-12-31', 1140), atMin('2027-02-28', 1140), atMin('2027-03-31', 1140)]));
  });
  it('TODAY-RemindEdit-09 yearly on 29 February 2028 rings 28 February 2029', () => {
    useTestClock('2028-03-01T09:00');
    const at = rings([rem({ repeat: 'Every year', date: '2028-02-29' })], 400);
    expect(at).toContain(atMin('2029-02-28', 1140));
  });
  it('TODAY-Todo-10 a finished task silences its reminder, TODAY-Todo-11 reopening brings it back', () => {
    expect(plan([rem({ todoId: 't1' })], [todo({ doneAt: 1 })])).toEqual([]);
    expect(plan([rem({ todoId: 't1' })], [todo({})])).toHaveLength(1);
  });
  it('a one-off in the past asks for nothing', () => {
    expect(plan([rem({ time: 8 * 60 })])).toEqual([]);
  });
  it('a Person reminder never pings in P1 (in-app only)', () => {
    expect(plan([rem({ trigger: 'Person', time: null, person: 'Asha' })])).toEqual([]);
  });
});
