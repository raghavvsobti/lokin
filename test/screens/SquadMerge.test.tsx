import * as router from 'expo-router';
import { Linking } from 'react-native';
import { within } from '@testing-library/react-native';

import Person from '@/app/Person';
import PersonAdd from '@/app/PersonAdd';
import People from '@/app/squad';
import { useMemories } from '@/features/memories/store';
import { empty, useSquad, type Person as P } from '@/features/squad/store';
import '@/features/kids/store';
import '@/features/kids/selectors';
import { useStories } from '@/features/stories/store';
import { useTasks } from '@/features/tasks/store';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { asAndroid } from '../mocks';
import { act, fireEvent, renderScreen, screen } from '../render';

beforeEach(asAndroid);
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const state = () => useSquad.getState();
const one = (o: Partial<P> = {}) => state().addPerson({ name: 'Asha', rel: 'Friend', ...o } as never);
const get = (id: string) => state().people.find((p) => p.id === id)!;
const push = router.router.push as jest.Mock;

beforeEach(() => {
  useTestClock('2026-12-10T12:00:00Z');
  useSquad.setState(empty());
  params({});
  push.mockClear();
});

describe('numbers, merge and delete', () => {
  it('SQUAD-Merge-10 add a second number, make it the main one, save', async () => {
    const id = one({ phone: '+971501234567' });
    params({ id, open: 'phone' });
    await renderScreen(<PersonAdd />);
    await fireEvent.press(screen.getByText('Add another number'));
    await fireEvent.changeText(screen.getByLabelText('Number 2'), '+919820011111');
    await fireEvent.press(screen.getByText('Make main'));
    await fireEvent.press(screen.getByText('Save'));
    expect(get(id)).toMatchObject({ phone: '+919820011111', phones: ['+971501234567'] });
  });

  it('SQUAD-Merge-11 Call asks which number when there are two, and dials the one picked', async () => {
    const id = one({ phone: '+971501234567', phones: ['+919820011111'] });
    params({ id });
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    await renderScreen(<Person />);
    expect(screen.getByText('2 numbers')).toBeTruthy();
    await fireEvent.press(screen.getByText('Call'));
    await fireEvent.press(screen.getByText('Phone call'));
    expect(screen.getByText('Which number for Asha?')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('+919820011111')); });
    expect(open).toHaveBeenCalledWith('tel:+919820011111');
    open.mockRestore();
  });

  it('SQUAD-Merge-12 merge moves memories, stories and reminders, and Undo puts all of it back', async () => {
    const a = one({ phone: '+971501234567' });
    const b = one({ name: 'Asha Work', phone: '+919820011111' });
    const m = useMemories.getState().add({ text: 'Beach', people: [a, b], day: '2026-12-01' })!;
    const st = useStories.getState().add({ title: 'Trip', body: 'We went', people: [b] } as never)!;
    const base = { createdAt: 1, updatedAt: 1, deletedAt: null };
    useTasks.setState({ reminders: [{ ...base, id: 'r', title: 'Ask', from: '', trigger: 'Person', date: '2026-12-11', time: null, place: '', person: 'Asha', personId: b, repeat: 'Never', nudge: 'None', style: 'Notification' } as never] });
    const mem = () => useMemories.getState().memories.find((x) => x.id === m)!.people;
    const story = () => useStories.getState().stories.find((x) => x.id === st)!.people;
    const rem = () => useTasks.getState().reminders[0]!.personId;
    params({ id: a });
    await renderScreen(<><Person /><ToastHost /></>);
    expect(screen.getByText('Asha Work looks like the same person')).toBeTruthy();
    await fireEvent.press(screen.getByText('Merge with someone'));
    await fireEvent.press(screen.getByText('Asha Work'));
    await fireEvent.press(screen.getByText('Merge'));
    expect(get(b).deletedAt).not.toBeNull();
    expect(get(a).phones).toEqual(['+919820011111']);
    expect([mem(), story(), rem()]).toEqual([[a], [a], a]);
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(get(b).deletedAt).toBeNull();
    expect(get(a).phones).toBeUndefined();
    expect([mem(), story(), rem()]).toEqual([[a, b], [b], b]);
  });

  it('SQUAD-Merge-13 delete sits on their page, asks first, and has Undo', async () => {
    const id = one();
    params({ id });
    await renderScreen(<><Person /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Delete Asha'));
    expect(get(id).deletedAt).toBeNull();
    await fireEvent.press(screen.getByText('Delete'));
    expect(get(id).deletedAt).not.toBeNull();
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(get(id).deletedAt).toBeNull();
  });

  it('SQUAD-Merge-14 holding a face offers Merge and Delete, and each opens its step', async () => {
    const id = one({ name: 'Asha' });
    const r = await renderScreen(<People />);
    for (const [label, manage] of [['Merge', 'merge'], ['Delete', 'delete']] as const) {
      await act(async () => { fireEvent(within(screen.getByTestId('face-strip')).getByLabelText('Asha'), 'longPress'); });
      await act(async () => { fireEvent.press(screen.getByText(label)); });
      expect(push).toHaveBeenLastCalledWith(expect.objectContaining({ pathname: '/Person', params: { id, manage } }));
    }
    await r.unmount();
    params({ id, manage: 'delete' });
    await renderScreen(<Person />);
    expect(screen.getByText('Delete Asha?')).toBeTruthy();
  });
});
