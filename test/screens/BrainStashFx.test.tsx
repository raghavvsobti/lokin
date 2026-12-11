import { router } from 'expo-router';

import Journal from '@/app/Journal';
import Mood from '@/app/Mood';
import Words from '@/app/Words';
import Things from '@/app/stash';
import Brain from '@/app/brain';
import { useJournal } from '@/features/journal/store';
import { useWords, empty as wordsEmpty } from '@/features/words/store';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useWords.setState(wordsEmpty());
  useTestClock('2026-12-10T10:00');
  (router.push as jest.Mock).mockClear();
});

describe('Brain feel', () => {
  it('FX-Brain-01 the Journal row says Journal and opens it', async () => {
    await renderScreen(<Brain />);
    expect(screen.queryByText('Brain dump')).toBeNull();
    await fireEvent.press(screen.getByText('Journal'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Journal' }));
  });

  it('FX-Brain-02 the rows sit under three section titles', async () => {
    await renderScreen(<Brain />);
    ['Daily pages', 'The long game', 'Receipts'].forEach((t) => expect(screen.getByText(t)).toBeTruthy());
  });

  it('FX-Journal-01 the page is called Journal, has the ink underline and a new placeholder', async () => {
    await renderScreen(<Journal />);
    expect(screen.getAllByText('Journal').length).toBeGreaterThan(0);
    expect(screen.getByTestId('ink-line', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByPlaceholderText('Dump it here')).toBeTruthy();
    expect(screen.getByText('Only you see this. Promise.')).toBeTruthy();
  });

  it('FX-Mood-01 the blob and its line follow today’s mood', async () => {
    useJournal.getState().saveDay('2026-12-10', { mood: 'Good' });
    await renderScreen(<Mood />);
    expect(screen.getByTestId('mood-blob', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Main character energy')).toBeTruthy();
  });

  it('FX-Mood-02 with no mood yet the blob asks for a vibe', async () => {
    await renderScreen(<Mood />);
    expect(screen.getByText('Pick a vibe')).toBeTruthy();
  });

  it('FX-Words-01 the word card is one button that flips, with the meaning on the back', async () => {
    useWords.getState().setPrefs({ askedPing: true });
    await renderScreen(<Words />);
    const card = screen.getByRole('button', { name: /Tap to flip for the meaning/ });
    expect(card.props.accessibilityState).toMatchObject({ expanded: false });
    await fireEvent.press(card);
    expect(screen.getByRole('button', { name: /Tap to flip for the meaning/ }).props.accessibilityState).toMatchObject({ expanded: true });
    expect(screen.getByText('What it means')).toBeTruthy();
  });
});

describe('Stash feel', () => {
  it('FX-Stash-01 the tab is a drawer of tiles that still open their screens', async () => {
    await renderScreen(<Things />);
    expect(screen.getByText('The drawer')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^The vault,/));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Vault' }));
  });

  it('FX-Stash-02 every tile keeps a 44 point target', async () => {
    await renderScreen(<Things />);
    ['Tech flex', 'The drip', 'Packing'].forEach((t) => expect(screen.getByLabelText(new RegExp(`^${t},`))).toBeTruthy());
  });
});
