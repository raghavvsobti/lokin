import * as router from 'expo-router';
import { Linking, StyleSheet } from 'react-native';

import Tasks from '@/app/Tasks';
import '@/features/alarms/selectors';
import { planReminders } from '@/features/alarms/planners';
import { useTasks, empty as tasksEmpty } from '@/features/tasks/store';
import type { NewReminder, TasksData } from '@/features/tasks/store';
import { shortDue } from '@/features/today/dates';
import { setStatus } from '@/lib/notify/permissions';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { ToastHost, toast } from '@/ui';
import { advance, useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen } from '../render';

const A = () => useTasks.getState();
const base: NewReminder = { title: 'R', from: '', trigger: 'Time', date: '2026-12-10', time: 19 * 60, place: '', person: '', repeat: 'Never', nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '' };
const add = (o: Partial<NewReminder>) => A().saveReminder({ ...base, ...o });
const plan = (at: number) => planReminders({ tasks: { todos: A().todos, reminders: A().reminders } as TasksData }, at);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  toast('.', { ms: 1 }); // the toast store is global: clear what a test before left
  advance(5);
  registry.resetAll();
  useTasks.setState(tasksEmpty());
  (router.router.push as jest.Mock).mockClear();
  (router.useLocalSearchParams as jest.Mock).mockReturnValue({});
  setStatus({ permission: 'granted', exact: 'n/a', problems: [] });
});

describe('Reminders (Tasks screen)', () => {
  it('TODAY-Tasks-10 with notifications denied a banner says alerts are off and Open settings opens the system settings', async () => {
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    setStatus({ permission: 'denied' });
    await renderScreen(<Tasks />);
    expect(screen.getByText('Alerts are off. Reminders will not ring.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Open settings' }));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('TODAY-Tasks-10 with notifications granted there is no banner', async () => {
    await renderScreen(<Tasks />);
    expect(screen.queryByText('Alerts are off. Reminders will not ring.')).toBeNull();
  });

  it('TODAY-Tasks-11 a Person reminder shows the person as its trail', async () => {
    add({ title: 'Call back', trigger: 'Person', person: 'Asha', time: null });
    await renderScreen(<Tasks />);
    expect(screen.getByText('Asha')).toBeTruthy();
    expect(screen.queryByText('Any time')).toBeNull();
  });

  it('TODAY-Tasks-12 a reminder from Squad says "From Squad" and the line opens Squad', async () => {
    add({ title: 'Call Asha', source: 'squad' });
    await renderScreen(<Tasks />);
    await fireEvent.press(screen.getByText('From Squad'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Squad' }));
  });

  it('TODAY-Tasks-13 at font scale 2 a long date wraps beside a title that is free to wrap', async () => {
    const { PixelRatio } = require('react-native') as typeof import('react-native');
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    add({ title: 'T'.repeat(90), date: '2026-12-31', repeat: 'Never' });
    await renderScreen(<Tasks />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Upcoming' }));
    const title = screen.getByText('T'.repeat(90));
    expect(title.props.numberOfLines).toBeUndefined();
    const date = screen.getByText(shortDue('2026-12-31', '2026-12-10'));
    expect(date.props.numberOfLines).toBeUndefined();
    const flat = StyleSheet.flatten(date.props.style);
    expect(flat.maxWidth).toBeDefined();
    expect(flat.textAlign).toBe('right');
    const col = StyleSheet.flatten(title.parent!.props.style);
    expect(col).toMatchObject({ flex: 1, minWidth: 0 });
  });

  it('TODAY-Tasks-14 when the phone zone moves the day on, the Today list is recomputed', async () => {
    useTestClock('2026-12-10T20:00', 'UTC');
    add({ title: 'Tomorrow in Kolkata', date: '2026-12-11' });
    const view = await renderScreen(<Tasks />);
    expect(screen.queryByText('Tomorrow in Kolkata')).toBeNull();
    expect(screen.getByText('Nothing due. Tap + to add one.')).toBeTruthy();
    await act(async () => { useSettings.setState({ travelTime: false, homeTz: 'Asia/Kolkata' }); });
    expect(screen.getByText('Tomorrow in Kolkata')).toBeTruthy();
    view.unmount();
  });

  it('TODAY-Tasks-17 Undo after a tick opens the reminder again and its notifications come back', async () => {
    const id = add({ title: 'Call bank' });
    const at = Date.now();
    expect(plan(at)).toHaveLength(1);
    await renderScreen(<><Tasks /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Call bank, not done'));
    expect(A().reminders.find((r) => r.id === id)!.doneOn).toBe('2026-12-10');
    expect(plan(at)).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(A().reminders.find((r) => r.id === id)!.doneOn).toBeUndefined();
    expect(plan(at)).toHaveLength(1);
  });
});
