import '@/features';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { useTestClock } from '../../../../test/clock';
import { useTasks } from '@/features/tasks/store';
import { useToday } from '../store';
import { setMode } from '../actions';

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
});

describe('day modes', () => {
  it('TODAY-Modes-01 Sick "In 3 days" covers the 10th, 11th and 12th, Normal on the 13th', () => {
    setMode('Sick', { end: 'In 3 days' });
    const d = useToday.getState().modeDays;
    expect([d['2026-12-10'], d['2026-12-11'], d['2026-12-12'], d['2026-12-13']]).toEqual(['Sick', 'Sick', 'Sick', undefined]);
  });
  it('TODAY-Modes-02 back to Normal ends the span: future days Normal, past days still Sick', () => {
    useToday.setState({ modeDays: { '2026-12-08': 'Sick', '2026-12-09': 'Sick' } });
    setMode('Sick', { end: 'In a week' });
    setMode('Normal');
    const d = useToday.getState().modeDays;
    expect(d['2026-12-08']).toBe('Sick');
    expect(d['2026-12-10']).toBeUndefined();
    expect(d['2026-12-14']).toBeUndefined();
  });
  it('TODAY-Modes-03 Sick tonight is Normal the next day', () => {
    setMode('Sick', { end: 'Tonight' });
    expect(useToday.getState().modeDays['2026-12-11']).toBeUndefined();
    expect(useToday.getState().modeUntil).toBe('2026-12-10');
  });
  it('a picked end day holds the mode until then', () => {
    setMode('Travel', { until: '2026-12-20' });
    expect(useToday.getState().modeDays['2026-12-20']).toBe('Travel');
    expect(useToday.getState().modeDays['2026-12-21']).toBeUndefined();
  });
});

describe('task counts', () => {
  it('TODAY-Main-08 TODAY-Todo-13 open tasks count the main quest: 4 side plus 1 main is 5', () => {
    for (const t of ['a', 'b', 'c', 'd']) useTasks.getState().addTodo({ title: t });
    useTasks.getState().addTodo({ title: 'Big', main: true });
    useTasks.getState().addTodo({ title: 'Done', doneAt: 1 });
    expect(stat('tasks.openCount')).toBe(5);
  });
});
