import '@/features/shell/selectors';
import '@/features/pending-stats';

import { router } from 'expo-router';

import Inbox from '@/app/Inbox';
import { whenLabel } from '@/features/shell/inboxFormat';
import { inboxAdd, useInbox } from '@/lib/inbox';
import { setSettings, useSettings, empty } from '@/lib/settings';
import { useNotes } from '@/features/notes/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const add = (over: Partial<Parameters<typeof inboxAdd>[0]> = {}) =>
  inboxAdd({ key: `water:${Math.random()}`, fireAt: Date.now() + Math.random(), kind: 'water', title: 'Water check', body: 'A glass now', to: 'Water', source: 'delivered', ...over })!;

beforeEach(async () => {
  await registry.whenHydrated();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true });
  useInbox.setState({ items: [] });
  jest.clearAllMocks();
  require('@/lib/notify').usePings.getState().setRow('water', true);
  useTestClock('2026-12-10T10:00');
});

describe('Inbox', () => {
  it('START-Inbox-01 starts empty', () => {
    expect(useInbox.getState().items).toEqual([]);
  });

  it('START-Inbox-02 says nothing is here and offers Pings', async () => {
    await renderScreen(<Inbox />);
    expect(screen.getByText('Quiet in here.')).toBeTruthy();
    expect(screen.getByText('Pings you get show up here. For now it is just you.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Pick what pings you'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Pings' }));
  });

  it('START-Inbox-05 groups yesterday 23:50 under Yesterday at 00:10', async () => {
    const at = useTestClock('2026-12-10T23:50');
    add({ title: 'Late one', receivedAt: at, fireAt: at });
    useTestClock('2026-12-11T00:10');
    await renderScreen(<Inbox />);
    expect(screen.getAllByText('Yesterday')).toHaveLength(2);
  });

  it('START-Inbox-06 says now for 30 seconds ago', () => {
    const at = useTestClock('2026-12-10T10:00');
    expect(whenLabel(at - 30_000, at)).toBe('now');
    expect(whenLabel(at - 5 * 60_000, at)).toBe('10:00 am'.replace('10:00', '9:55'));
  });

  it('START-Inbox-07 opens the target with its params and marks the row read', async () => {
    const note = useNotes.getState().create(null);
    const it = add({ to: 'NoteEdit', params: { id: note } });
    await renderScreen(<Inbox />);
    await fireEvent.press(screen.getByLabelText(/^Water check/));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/NoteEdit', params: { id: note } }));
    expect(useInbox.getState().items.find((x) => x.id === it.id)?.readAt).not.toBeNull();
  });

  it('START-Inbox-08 says the item is gone when its record was deleted', async () => {
    add({ to: 'SupplyItem', params: { id: 'gone' } });
    await renderScreen(<><Inbox /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText(/^Water check/));
    expect(screen.getByText('That item is gone.')).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('START-Inbox-09 marks everything read', async () => {
    add({ title: 'One' });
    add({ title: 'Two' });
    await renderScreen(<Inbox />);
    expect(screen.getByText('2 new')).toBeTruthy();
    await fireEvent.press(screen.getByText('Mark all read'));
    await waitFor(() => expect(screen.getByText('All caught up')).toBeTruthy());
  });

  it('START-Inbox-10 disables Mark all read when nothing is unread', async () => {
    await renderScreen(<Inbox />);
    expect(screen.getByRole('button', { name: 'Mark all read' }).props.accessibilityState.disabled).toBe(true);
  });

  it('START-Inbox-11 removes a row and Undo brings it back', async () => {
    add({ title: 'Keep me' });
    await renderScreen(<><Inbox /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Remove Keep me'));
    expect(screen.queryByLabelText(/^Keep me/)).toBeNull();
    await fireEvent.press(screen.getByText('Undo'));
    expect(screen.getByLabelText(/^Keep me/)).toBeTruthy();
  });

  it('START-Inbox-12 keeps 200 and drops the oldest', () => {
    for (let i = 0; i < 205; i += 1) add({ key: `k${i}`, fireAt: 1000 * i, receivedAt: 1000 * i });
    const live = useInbox.getState().items.filter((x) => x.deletedAt === null);
    expect(live).toHaveLength(200);
    expect(live.some((x) => x.key === 'k0')).toBe(false);
  });

  it('START-Inbox-13 creates nothing for a kind that is off', async () => {
    const { usePings } = require('@/lib/notify') as typeof import('@/lib/notify');
    usePings.getState().setRow('water', false);
    expect(add({})).toBeNull();
    usePings.getState().setRow('water', true);
  });

  it('START-Inbox-14 reads title, time, body and Unread in one label', async () => {
    add({ title: 'Water check', body: 'A glass now' });
    await renderScreen(<Inbox />);
    const label = screen.getByLabelText(/^Water check/).props.accessibilityLabel as string;
    expect(label).toMatch(/Water check, .*, A glass now\. Unread\./);
  });

  it('draws every ping kind', async () => {
    const { ALL_KINDS } = require('@/lib/notify') as typeof import('@/lib/notify');
    const { KIND_LOOK } = require('@/features/shell/kindIcons') as typeof import('@/features/shell/kindIcons');
    expect(Object.keys(KIND_LOOK).sort()).toEqual([...ALL_KINDS].sort());
    setSettings({ mode: 'local' });
  });
});
