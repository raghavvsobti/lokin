import * as Notifications from 'expo-notifications';
import * as router from 'expo-router';

import RemindEdit from '@/app/RemindEdit';
import { planReminders } from '@/features/alarms/planners';
import '@/features/alarms/planners';
import { useSquad, empty as squadEmpty } from '@/features/squad/store';
import { useTasks, empty as tasksEmpty } from '@/features/tasks/store';
import type { NewReminder, TasksData } from '@/features/tasks/store';
import { formatDay } from '@/lib/format';
import { nextOccurrence } from '@/lib/notify';
import { resetNotifyEnv } from '@/lib/notify/env';
import { resetEngine } from '@/lib/notify/engine';
import { resetStatus, setStatus } from '@/lib/notify/permissions';
import { registry } from '@/lib/registry';
import { addDays, dayKey } from '@/lib/time';
import { ToastHost, toast } from '@/ui';
import { advance, useTestClock } from '../clock';
import { pickerCalls, queuePicked, scheduled, wallDate } from '../mocks';
import { fireEvent, renderScreen, screen } from '../render';

const A = () => useTasks.getState();
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const base: NewReminder = { title: 'R', from: '', trigger: 'Time', date: '2026-12-10', time: 19 * 60, place: '', person: '', repeat: 'Never', nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '' };
const plan = (at: number) => planReminders({ tasks: { todos: A().todos, reminders: A().reminders } as TasksData }, at);
const only = () => A().reminders[0];
const type = async (title: string) => fireEvent.changeText(screen.getByLabelText('Remind me to'), title);
const perm = (granted: boolean) => (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted, status: granted ? 'granted' : 'denied', canAskAgain: true });

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  toast('.', { ms: 1 }); // the toast store is global: clear what a test before left
  advance(5);
  registry.resetAll();
  resetNotifyEnv();
  resetEngine();
  resetStatus();
  useTasks.setState(tasksEmpty());
  useSquad.setState(squadEmpty());
  params({});
  (router.router.back as jest.Mock).mockClear();
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true, status: 'granted', canAskAgain: true });
});

describe('RemindEdit', () => {
  it('TODAY-RemindEdit-01 with an empty title Save does nothing', async () => {
    await renderScreen(<RemindEdit />);
    await fireEvent.press(screen.getByText('Save'));
    expect(A().reminders).toHaveLength(0);
    await type('   ');
    await fireEvent.press(screen.getByText('Save'));
    expect(A().reminders).toHaveLength(0);
  });

  it('TODAY-RemindEdit-02 a date 18 days ahead can be picked, and the picker starts today', async () => {
    await renderScreen(<RemindEdit />);
    await type('Car PUC expires');
    queuePicked(wallDate(2026, 12, 28));
    await fireEvent.press(screen.getByLabelText(/^Date, /));
    const call = pickerCalls()[0] as { mode: string; minimumDate: Date };
    expect(call.mode).toBe('date');
    expect(call.minimumDate.getTime()).toBe(new Date(2026, 11, 10).getTime());
    expect(screen.getByLabelText(`Date, ${formatDay('2026-12-28', 'short')}`)).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(only().date).toBe('2026-12-28');
  });

  it('TODAY-RemindEdit-03 a time earlier today with repeat Never says it has passed and cannot be saved', async () => {
    await renderScreen(<RemindEdit />);
    await type('Call bank');
    queuePicked(wallDate(2026, 12, 10, 8 * 60));
    await fireEvent.press(screen.getByLabelText(/^Time, /));
    expect(screen.getByText('That time has passed. Pick a later time.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(A().reminders).toHaveLength(0);
  });

  it('TODAY-RemindEdit-04 a time earlier today with Every day saves and next rings tomorrow', async () => {
    await renderScreen(<RemindEdit />);
    await type('Vitamin D');
    queuePicked(wallDate(2026, 12, 10, 8 * 60));
    await fireEvent.press(screen.getByLabelText(/^Time, /));
    await fireEvent.press(screen.getByText('Repeat').parent!.parent!);
    await fireEvent.press(screen.getByText('Every day'));
    expect(screen.queryByText('That time has passed. Pick a later time.')).toBeNull();
    await fireEvent.press(screen.getByText('Save'));
    expect(only()).toMatchObject({ repeat: 'Every day', time: 480 });
    const [req] = plan(Date.now());
    const next = nextOccurrence(req, Date.now());
    expect(dayKey(next!.at)).toBe(addDays('2026-12-10', 1));
  });

  it('TODAY-RemindEdit-05 a new reminder has no early nudge and snoozes 10 min', async () => {
    await renderScreen(<RemindEdit />);
    await type('Bins');
    await fireEvent.press(screen.getByText('Save'));
    expect(only()).toMatchObject({ nudge: 'None', snooze: '10 min' });
    expect(plan(Date.now()).filter((r) => r.key.endsWith(':nudge'))).toHaveLength(0);
  });

  it('TODAY-RemindEdit-10 when scheduling throws the reminder is saved once and the person is told', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    setStatus({ permission: 'granted' }); // so only the failing schedule can explain the message
    const writes = jest.spyOn(useTasks.getState(), 'saveReminder');
    await renderScreen(<><RemindEdit /><ToastHost /></>);
    await type('Bins');
    await fireEvent.press(screen.getByText('Save'));
    expect(A().reminders).toHaveLength(1);
    expect(writes).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Saved. This one will not ring until alerts are on.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open settings' })).toBeTruthy();
  });

  it('TODAY-RemindEdit-10 when scheduling works there is no warning', async () => {
    setStatus({ permission: 'granted' });
    await renderScreen(<><RemindEdit /><ToastHost /></>);
    await type('Bins');
    await fireEvent.press(screen.getByText('Save'));
    expect(A().reminders).toHaveLength(1);
    expect(scheduled().length).toBeGreaterThan(0);
    expect(screen.queryByText('Saved. This one will not ring until alerts are on.')).toBeNull();
  });

  it('TODAY-RemindEdit-11 with notifications denied Save keeps the reminder and says it will not ring until alerts are on', async () => {
    perm(false);
    await renderScreen(<><RemindEdit /><ToastHost /></>);
    await type('Bins');
    await fireEvent.press(screen.getByText('Save'));
    expect(A().reminders).toHaveLength(1);
    expect(screen.getByText('Saved. This one will not ring until alerts are on.')).toBeTruthy();
    expect(scheduled()).toHaveLength(0);
  });

  it('TODAY-RemindEdit-12 a build without location offers only Time and Person', async () => {
    await renderScreen(<RemindEdit />);
    expect(screen.getByRole('tab', { name: 'Time' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Person' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Place' })).toBeNull();
    expect(screen.queryByText(/Needs location/)).toBeNull();
  });

  it('TODAY-RemindEdit-13 picking Asha on a Person reminder saves her id', async () => {
    const asha = useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend' } as never);
    await renderScreen(<RemindEdit />);
    await type('Say hi');
    await fireEvent.press(screen.getByRole('tab', { name: 'Person' }));
    await fireEvent.press(screen.getByText('Pick a person'));
    await fireEvent.press(screen.getByText('Asha'));
    await fireEvent.press(screen.getByText('Save'));
    expect(only()).toMatchObject({ trigger: 'Person', person: 'Asha', personId: asha });
  });

  it('TODAY-RemindEdit-15 Delete then Undo brings the reminder and its notification back', async () => {
    const id = A().saveReminder({ ...base, title: 'Call bank', date: '2026-12-11' });
    params({ id });
    await renderScreen(<><RemindEdit /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Delete reminder'));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(only().deletedAt).not.toBeNull();
    expect(plan(Date.now())).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(only().deletedAt).toBeNull();
    expect(plan(Date.now()).length).toBeGreaterThan(0);
  });

  it('TODAY-RemindEdit-16 opened from a task due 15 December it carries the title and the date', async () => {
    const tid = A().addTodo({ title: 'Pay rent', due: '2026-12-15' });
    params({ task: tid });
    await renderScreen(<RemindEdit />);
    expect(screen.getByLabelText('Remind me to').props.value).toBe('Pay rent');
    expect(screen.getByLabelText(`Date, ${formatDay('2026-12-15', 'short')}`)).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(only()).toMatchObject({ todoId: tid, date: '2026-12-15' });
    expect(A().todos[0].reminderId).toBe(only().id);
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('RemindEdit blocked Save', () => {
  it('TODAY-RemindEdit-40 no title: Save buzzes, saves nothing and shows Name it first in red', async () => {
    await renderScreen(<RemindEdit />);
    expect(screen.queryByText('Name it first.')).toBeNull();
    refusedHaptics().notificationAsync.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(A().reminders).toHaveLength(0);
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Name it first.')).toBe(true);
    await type('Call mum');
    expect(screen.queryByText('Name it first.')).toBeNull();
  });
});
