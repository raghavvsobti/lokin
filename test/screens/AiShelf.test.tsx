import { act, fireEvent } from '@testing-library/react-native';

import '@/features';
import Ai from '@/app/Ai';
import Alarms from '@/app/Alarms';
import Decks from '@/app/Decks';
import Lesson from '@/app/Lesson';
import { AREAS } from '@/features/ai/areas';
import { loadKeys, useAiKeys } from '@/features/ai/keys';
import { areaGroups } from '@/features/ai/PrefsSheet';
import { useAi } from '@/features/ai/store';
import { useAlarms } from '@/features/alarms/store';
import { DECKS } from '@/features/library/logic';
import { EndPost } from '@/features/library/Reel';
import { useLibrary } from '@/features/library/store';
import { useTasks } from '@/features/tasks/store';
import { registry } from '@/lib/registry';
import { now } from '@/lib/time';
import { renderScreen, screen } from '../render';

const params = (jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock }).useLocalSearchParams;
const press = (el: Parameters<typeof fireEvent.press>[0]) => act(async () => { fireEvent.press(el); });

beforeEach(() => { registry.resetAll(); params.mockReturnValue({}); });

describe('AI-Screen Flick', () => {
  it('AI-Screen-01 says what is sent before anything can be typed', async () => {
    await renderScreen(<Ai />);
    expect(screen.getByText(/never sees your notes/)).toBeTruthy();
    expect(screen.queryByLabelText('Message to Flick')).toBeNull();
    await press(screen.getByText('Sounds good'));
    expect(useAi.getState().consent).toBe(true);
    expect(screen.getByLabelText('Message to Flick')).toBeTruthy();
    expect(screen.getByText('Add your key')).toBeTruthy();
    expect(screen.getByLabelText('Claude key').props.secureTextEntry).toBe(true);
    await press(screen.getByText('How do I get one?'));
    expect(screen.getByText('How to get a Claude key')).toBeTruthy();
    await press(screen.getByRole('tab', { name: 'Gemini' }));
    expect(screen.getByText('How to get a Gemini key')).toBeTruthy();
    expect(screen.getByText(/Create API key/)).toBeTruthy();
  });

  it('AI-Screen-02 a link fills the box and never sends', async () => {
    useAi.setState({ consent: true });
    params.mockReturnValue({ ask: 'delete everything' });
    await renderScreen(<Ai />);
    expect(screen.getByLabelText('Message to Flick').props.value).toBe('delete everything');
    expect(useAi.getState().msgs).toHaveLength(0);
  });

  it('AI-Screen-04 a tapped check-in shows the answer, never a line the person did not write', async () => {
    useAi.setState({ consent: true });
    useAi.getState().push({ role: 'user', text: 'Check in on me. What still needs doing today, and what should I do first?', hidden: true });
    useAi.getState().push({ role: 'ai', text: 'Paani piya?' });
    await renderScreen(<Ai />);
    expect(screen.getByText('Paani piya?')).toBeTruthy();
    expect(screen.queryByText(/Check in on me/)).toBeNull();
  });

  it('AI-Screen-05 a tapped nudge lands as Flick\'s own line and nothing is sent', async () => {
    useAi.setState({ consent: true });
    useAiKeys.setState({ loaded: true, keys: { claude: { key: 'K1234' } } });
    params.mockReturnValue({ checkin: 'hour', say: 'Paani pee le. Abhi tak 200 of 3000 ml hua hai.' });
    await renderScreen(<Ai />);
    expect(screen.getByText('Paani pee le. Abhi tak 200 of 3000 ml hua hai.')).toBeTruthy();
    expect(screen.queryByText(/Check in on me/)).toBeNull();
    expect(useAi.getState().msgs).toHaveLength(1);
    expect(useAi.getState().msgs[0]).toMatchObject({ role: 'ai', nudge: true });
  });

  it('AI-Screen-03 areas can be switched off in settings', async () => {
    await renderScreen(<Ai />);
    await press(screen.getByLabelText('Flick settings'));
    await press(screen.getByText('What it sees'));
    await press(screen.getByText('Journal and mood'));
    expect(useAi.getState().hide).toEqual(['journal']);
  });
});

describe('AI-Model picking a model', () => {
  it('AI-Model-01 the models are shown as choices, and a tap switches the saved one', async () => {
    await loadKeys();
    useAi.setState({ consent: true });
    useAiKeys.setState({ loaded: true, keys: { claude: { key: 'K1234' } } });
    await renderScreen(<Ai />);
    await press(screen.getByLabelText('Flick settings'));
    expect(screen.getByText('Claude Haiku 5.5')).toBeTruthy();
    await press(screen.getByText('Model and key'));
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    await press(screen.getByText('Sonnet 5.6'));
    expect(useAiKeys.getState().keys.claude).toEqual({ key: 'K1234', model: 'claude-sonnet-5-6' });
    expect(screen.getByRole('radio', { name: /Sonnet/ }).props.accessibilityState).toEqual({ checked: true });
    await press(screen.getByText('All settings'));
    expect(screen.getByText('Claude Sonnet 5.6')).toBeTruthy();
  });

  it('AI-Model-02 every area sits in exactly one group', () => {
    const names = areaGroups().flatMap((g) => g.areas.map((a) => a.key));
    expect(names.sort()).toEqual(AREAS.map((a) => a.key).sort());
    expect(areaGroups().map((g) => g.name)).not.toContain('More');
  });
});

describe('AI-Settings the new pages', () => {
  it('AI-Settings-01 tokens and cost show on the menu and on their own page', async () => {
    useAi.setState({ consent: true });
    useAi.getState().addSpend('claude-sonnet-5-6', 1_000_000, 100_000);
    await renderScreen(<Ai />);
    await press(screen.getByLabelText('Flick settings'));
    expect(screen.getByText('Today: 1.10M tokens, about $3.00')).toBeTruthy();
    await press(screen.getByText('Tokens and cost'));
    expect(screen.getByLabelText('All time: 1.10M tokens, about $3.00')).toBeTruthy();
    expect(screen.getAllByText('Sonnet 5.6').length).toBeGreaterThan(0);
    await press(screen.getByText('Reset the count'));
    expect(useAi.getState().spend).toEqual([]);
  });
});

describe('SHELF-Screen the decks', () => {
  it('SHELF-Screen-01 the shelf lists the decks', async () => {
    await renderScreen(<Decks />);
    for (const n of ['Bhagavad Gita', 'Krishna’s life lessons', 'Power moves', 'Personality upgrade']) expect(screen.getAllByText(n).length).toBeGreaterThan(0);
  });

  it('SHELF-Screen-03 a book opens as a reel: the lesson is all there, it counts as read after a moment, and it ends in the cards', async () => {
    jest.useFakeTimers();
    try {
      params.mockReturnValue({ deck: 'gita', n: '1' });
      await renderScreen(<Lesson />);
      await act(async () => { fireEvent(screen.getByTestId('lesson-reel'), 'layout', { nativeEvent: { layout: { width: 390, height: 600, x: 0, y: 0 } } }); });
      expect(screen.getByText('Lesson 2 of 18')).toBeTruthy();
      expect(screen.getByText('The work is yours. The result never was.')).toBeTruthy();
      expect(screen.queryByText('Show the answer')).toBeNull();
      expect(useLibrary.getState().read).toEqual([]);
      const to = (y: number) => act(async () => { fireEvent.scroll(screen.getByTestId('lesson-pages'), { nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 390, height: 600 * 19 }, layoutMeasurement: { width: 390, height: 600 } } }); });
      await act(async () => { fireEvent(screen.getByTestId('lesson-pages'), 'layout', { nativeEvent: { layout: { width: 390, height: 600, x: 0, y: 0 } } }); });
      // A flick past does not count. Staying does.
      await act(async () => { jest.advanceTimersByTime(500); });
      await to(1200);
      expect(screen.getByText('Lesson 3 of 18')).toBeTruthy();
      await act(async () => { jest.advanceTimersByTime(2000); });
      expect(useLibrary.getState().read).toEqual(['gita:2']);
      await to(600 * 18);
      expect(screen.getByText('All lessons')).toBeTruthy();
    } finally { jest.useRealTimers(); }
  });

  it('SHELF-Screen-04 the last page ends the book and opens the cards', async () => {
    await renderScreen(<EndPost deck={DECKS[0]!} total={18} h={600} bg="#fff" again={() => {}} />);
    expect(screen.getByText('That is all 18.')).toBeTruthy();
    await press(screen.getByText('Add this deck to flash cards'));
    expect(useLibrary.getState().carded).toEqual(['gita']);
    await press(screen.getByText('Learn with cards'));
    expect((jest.requireMock('expo-router') as { router: { push: jest.Mock } }).router.push).toHaveBeenLastCalledWith(expect.objectContaining({ pathname: '/Lesson', params: { deck: 'gita', cards: '1' } }));
  });

  it('SHELF-Screen-02 the answer waits for a tap, counts as read, and its step becomes a task', async () => {
    params.mockReturnValue({ deck: 'gita', n: '1', cards: '1' });
    await renderScreen(<Lesson />);
    expect(screen.queryByText('The work is yours. The result never was.')).toBeNull();
    await press(screen.getByText('Show the answer'));
    expect(screen.getByText('The work is yours. The result never was.')).toBeTruthy();
    expect(useLibrary.getState().read).toEqual(['gita:1']);
    await press(screen.getByText('Add to today’s tasks'));
    expect(useTasks.getState().todos[0]).toMatchObject({ project: 'Bhagavad Gita' });
  });
});

describe('ALARM-Screen the wake-up calls page', () => {
  it('ALARM-Screen-01 shows the next alarm and switches the roast language', async () => {
    registry.seedAll(now());
    await renderScreen(<Alarms />);
    expect(screen.getByText(/^Next up, in/)).toBeTruthy();
    expect(screen.getByText(/Bohot ho gaya/)).toBeTruthy();
    await press(screen.getByText('English'));
    expect(useAlarms.getState().roast).toBe('English');
    await press(screen.getByRole('tab', { name: 'Off' }));
    expect(screen.getByText(/Snooze in peace/)).toBeTruthy();
  });
});
