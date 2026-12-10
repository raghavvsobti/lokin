import Goals from '@/app/Goals';
import GoalAdd from '@/app/GoalAdd';
import Journal from '@/app/Journal';
import Mood from '@/app/Mood';
import Words from '@/app/Words';
import { useGoals, empty as goalsEmpty } from '@/features/goals/store';
import { useJournal, empty as journalEmpty } from '@/features/journal/store';
import { useWords, empty as wordsEmpty } from '@/features/words/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

beforeEach(async () => {
  await registry.whenHydrated();
  useGoals.setState(goalsEmpty());
  useJournal.setState(journalEmpty());
  useWords.setState(wordsEmpty());
  jest.clearAllMocks();
  useTestClock('2026-12-10T10:00');
});

describe('Goals', () => {
  it('LEARN-Goals-10 with no goals the hero offers Add a goal', async () => {
    await renderScreen(<Goals />);
    expect(screen.getByText('No goals yet')).toBeTruthy();
    expect(screen.getByText('Add a goal')).toBeTruthy();
  });
  it('LEARN-GoalAdd-10 saving with no name shows "Add a name" and saves nothing', async () => {
    await renderScreen(<GoalAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Add a name')).toBeTruthy();
    expect(useGoals.getState().goals).toHaveLength(0);
  });
});

describe('Journal', () => {
  it('LEARN-Journal-10 typing saves the page with no default mood', async () => {
    jest.useFakeTimers();
    await renderScreen(<><Journal /><ToastHost /></>);
    const field = screen.getAllByDisplayValue('')[0];
    await fireEvent.changeText(field, 'A good day');
    jest.advanceTimersByTime(1000);
    await waitFor(() => expect(useJournal.getState().entries[0]?.text).toBe('A good day'));
    expect(useJournal.getState().entries[0].mood).toBeNull();
    jest.useRealTimers();
  });
});

describe('Mood', () => {
  it('LEARN-Mood-10 an empty month says nothing is logged', async () => {
    await renderScreen(<Mood />);
    expect(screen.getByText('Nothing logged yet. Pick a mood above or write a page.')).toBeTruthy();
  });
});

describe('Words', () => {
  it('LEARN-Words-10b the first open shows the drop with Knew it and New to me', async () => {
    await renderScreen(<Words />);
    expect(screen.getByText('New to me')).toBeTruthy();
    expect(screen.getByText('Knew it')).toBeTruthy();
  });
});
