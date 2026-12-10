import * as router from 'expo-router';
import Grow from '@/app/Grow';
import { empty, useGrow } from '@/features/grow/store';
import { empty as manifestEmpty, useManifest } from '@/features/manifest/store';
import { create } from '@/lib/record';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen } from '../render';

const NOW = '2026-12-10T12:00';

beforeEach(() => {
  useTestClock(NOW);
  useGrow.setState(empty());
  useManifest.setState(manifestEmpty());
  (router.router.push as jest.Mock).mockClear();
});

const skill = (name: string, targetHours: number) => useGrow.getState().addSkill(name, targetHours);

describe('Grow', () => {
  it('GROW-Grow-01 GROW-Grow-02 a fresh install shows both empty states and no sample data', async () => {
    await renderScreen(<Grow />);
    expect(screen.getByText('No skills yet')).toBeTruthy();
    expect(screen.getByText('Add a skill')).toBeTruthy();
    expect(screen.getByText('Nothing to learn yet. Add a question you are curious about.')).toBeTruthy();
    expect(screen.queryByText('Guitar')).toBeNull();
    expect(screen.getByText('No pictures')).toBeTruthy();
    expect(screen.queryByText('Say it')).toBeNull();
  });

  it('GROW-Grow-05 progress reads "N of M hours" from logs and "Done" at the target', async () => {
    const a = skill('Guitar', 10);
    useGrow.getState().logPractice(a, 90);
    await renderScreen(<Grow />);
    expect(screen.getByText('1.5 of 10 hours')).toBeTruthy();
    await act(async () => { useGrow.getState().logPractice(a, 600); });
    expect(screen.getByText('Done')).toBeTruthy();
  });

  it('GROW-Grow-03 a skill is added through a sheet and validated', async () => {
    await renderScreen(<Grow />);
    await fireEvent.press(screen.getByLabelText('Add skill'));
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Skill name'), 'Spanish');
    await fireEvent.changeText(screen.getByLabelText('Hours to reach'), '40');
    await fireEvent.press(screen.getByText('Save'));
    expect(useGrow.getState().skills.map((s) => [s.name, s.targetHours])).toEqual([['Spanish', 40]]);
  });

  it('GROW-Grow-06 Log practice writes minutes from a chip and offers undo', async () => {
    skill('Cooking', 20);
    await renderScreen(<><Grow /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText(/^Log practice for Cooking/));
    await fireEvent.press(screen.getByText('60 min'));
    await fireEvent.press(screen.getByText('Log practice'));
    expect(useGrow.getState().logs.map((l) => l.minutes)).toEqual([60]);
    expect(await screen.findByText('Undo')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(useGrow.getState().logs.filter((l) => l.deletedAt === null)).toHaveLength(0);
  });

  it('GROW-Grow-11 Mark done learns today and a cleared list says so', async () => {
    useGrow.getState().addTopic('How do tides work?', 10);
    await renderScreen(<Grow />);
    expect(screen.getByText('How do tides work?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Mark done'));
    expect(useGrow.getState().topics[0].learnedOn).toBe('2026-12-10');
    expect(screen.getByText('Done')).toBeTruthy();
  });

  it('GROW-Grow-12 GROW-Grow-13 a topic learned on another day cannot be reopened from My list', async () => {
    const id = useGrow.getState().addTopic('Old one', 5);
    useGrow.getState().markLearned(id, '2026-12-01');
    await renderScreen(<Grow />);
    expect(screen.getByText('You cleared your list. Add more.')).toBeTruthy();
    await fireEvent.press(screen.getByText('My list'));
    await fireEvent.press(screen.getByLabelText('Old one'));
    expect(useGrow.getState().topics[0].learnedOn).toBe('2026-12-01');
  });

  it('GROW-Grow-08 GROW-Grow-09 the hero shows the next pending session and opens it with its ids', async () => {
    const m = create<never>({ id: 'm1', title: 'Calm', titleLocked: false, text: 'I am calm', mode: 'Read', slots: [{ id: 's1', minutes: 13 * 60 }], recordingId: null, goalId: null, since: '2026-12-01', countsFrom: '2026-12-01', pausedAt: null, cameTrueAt: null } as never);
    useManifest.setState({ items: [m] });
    await renderScreen(<Grow />);
    expect(screen.getByText('Next up, 1:00 pm')).toBeTruthy();
    await fireEvent.press(screen.getByText('Say it'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ params: expect.objectContaining({ id: 'm1', slotId: 's1' }) }));
    expect(useGrow.getState()).not.toHaveProperty('saidOn');
  });

  it('GROW-Grow-10 with every session done today the hero button reads All done today and is disabled', async () => {
    const m = create<never>({ id: 'm1', title: 'Calm', titleLocked: false, text: 'I am calm', mode: 'Read', slots: [{ id: 's1', minutes: 13 * 60 }], recordingId: null, goalId: null, since: '2026-12-01', countsFrom: '2026-12-01', pausedAt: null, cameTrueAt: null } as never);
    useManifest.setState({ items: [m] });
    useManifest.getState().complete('2026-12-10', 'm1', 's1');
    await renderScreen(<Grow />);
    expect(screen.queryByText('Say it')).toBeNull();
    expect(screen.getByRole('button', { name: 'All done today' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('GROW-Grow-16 one picture reads in the singular', async () => {
    useManifest.setState({ pictures: [{ id: 'p', deletedAt: null } as never] });
    await renderScreen(<Grow />);
    expect(screen.getByText('1 picture')).toBeTruthy();
  });
});
