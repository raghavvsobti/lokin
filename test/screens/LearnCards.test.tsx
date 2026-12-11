import type React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { AppState } from 'react-native';

import Brain from '@/app/brain';
import CardAdd from '@/app/CardAdd';
import { useCards, empty as cardsEmpty } from '@/features/cards/store';
import { useCardSession } from '@/features/cards/session';
import { useJournal, empty as journalEmpty } from '@/features/journal/store';
import { useRecap, empty as recapEmpty, seed as recapSeed } from '@/features/recap/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';

const params = (p: Record<string, string>) => (useLocalSearchParams as jest.Mock).mockReturnValue(p);

beforeEach(async () => {
  await registry.whenHydrated();
  useCards.setState(cardsEmpty());
  useJournal.setState(journalEmpty());
  useRecap.setState(recapEmpty());
  useCardSession.getState().reset();
  jest.clearAllMocks();
  params({});
  (router.canGoBack as jest.Mock).mockReturnValue(true);
  useTestClock('2026-12-10T10:00');
});

const deck = (name = 'Space') => useCards.getState().addDeck(name)!;
const card = (deckId: string, front: string, back = 'answer') => useCards.getState().addCard({ deckId, front, back })!;

describe('Cards (Brain)', () => {
  it('LEARN-Cards-06 Forgot sends the card to tomorrow, the counter reads "2 of 2" on the next card', async () => {
    const d = deck();
    const a = card(d.id, 'First');
    card(d.id, 'Second');
    await renderScreen(<><Brain /><ToastHost /></>);
    expect(screen.getByText('1 of 2')).toBeTruthy();
    await fireEvent.press(screen.getByText('Flip'));
    await fireEvent.press(screen.getByLabelText('Forgot, tomorrow'));
    expect(useCards.getState().cards.find((c) => c.id === a.id)!.dueDay).toBe('2026-12-11');
    expect(screen.getByText('Second')).toBeTruthy();
    expect(screen.getByText('2 of 2')).toBeTruthy();
  });
  it('LEARN-Cards-07 Undo after Easy restores interval and dueDay and soft deletes the review', async () => {
    const d = deck();
    const c = card(d.id, 'Only');
    await renderScreen(<><Brain /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Flip'));
    await fireEvent.press(screen.getByLabelText('Easy, 7 days'));
    expect(useCards.getState().cards[0]).toMatchObject({ interval: 7, dueDay: '2026-12-17' });
    await fireEvent.press(screen.getByText('Undo'));
    expect(useCards.getState().cards.find((x) => x.id === c.id)).toMatchObject({ interval: 0, dueDay: '2026-12-10' });
    expect(useCards.getState().reviews[0].deletedAt).not.toBeNull();
    expect(screen.getByText('Only')).toBeTruthy();
  });
  it('LEARN-Cards-10 three journal days in a row read "3 days"', async () => {
    for (const day of ['2026-12-08', '2026-12-09', '2026-12-10']) useJournal.getState().saveDay(day, { text: 'page' });
    await renderScreen(<Brain />);
    expect(screen.getByText('3 days')).toBeTruthy();
  });
  it('LEARN-Cards-11 an empty journal reads "Start"', async () => {
    await renderScreen(<Brain />);
    expect(screen.getAllByText('Start').length).toBeGreaterThan(0);
  });
  it('LEARN-Cards-13 with no Usage Access the Screen time row shows no number', async () => {
    await renderScreen(<Brain />);
    expect(screen.queryByText(/\d+h \d+m/)).toBeNull();
  });
  it('LEARN-Cards-14 an unseen recap reads "New"', async () => {
    useRecap.setState(recapSeed(Date.parse('2026-12-07T10:00:00Z')));
    await renderScreen(<Brain />);
    expect(screen.getByText('New')).toBeTruthy();
  });
  it('LEARN-Cards-15 a deck chip filters the session and survives a remount', async () => {
    const a = deck('Space');
    const b = deck('Spanish');
    card(a.id, 'Planet?');
    card(b.id, 'Hola?');
    const r = await renderScreen(<Brain />);
    await fireEvent.press(screen.getByText('Spanish'));
    expect(screen.getByText('Hola?')).toBeTruthy();
    expect(screen.queryByText('Planet?')).toBeNull();
    await r.unmount();
    await renderScreen(<Brain />);
    expect(screen.getByText('Hola?')).toBeTruthy();
    expect(useCards.getState().filterDeckId).toBe(b.id);
  });
  it('LEARN-Cards-17 a deleted card never appears', async () => {
    const d = deck();
    const c = card(d.id, 'Gone');
    useCards.getState().removeCard(c.id);
    await renderScreen(<Brain />);
    expect(screen.queryByText('Gone')).toBeNull();
    expect(screen.getByText('Deck is empty')).toBeTruthy();
  });
  it('LEARN-Cards-17b a card kept from v1 with no deck still shows and can be graded', async () => {
    useCards.setState({ cards: [{ ...card(deck().id, 'Legacy'), deckId: '' }], decks: [] });
    await renderScreen(<Brain />);
    expect(screen.getByText('Legacy')).toBeTruthy();
  });
  it('LEARN-Cards-18 the due list recomputes when the day changes while open', async () => {
    const d = deck();
    const c = card(d.id, 'Tomorrow card');
    useCards.getState().grade(c.id, 'forgot');
    const listeners: ((s: string) => void)[] = [];
    const sub = jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => {
      listeners.push(fn);
      return { remove: jest.fn() };
    }) as unknown as typeof AppState.addEventListener);
    await renderScreen(<Brain />);
    expect(screen.getByText('Nothing due. Nice.')).toBeTruthy();
    useTestClock('2026-12-11T08:00');
    await act(async () => { listeners.forEach((fn) => fn('active')); });
    await waitFor(() => expect(screen.getByText('Tomorrow card')).toBeTruthy());
    sub.mockRestore();
  });
  it('LEARN-Cards-19 the hero reads the front, then the back after a flip', async () => {
    card(deck().id, 'Front text', 'Back text');
    await renderScreen(<Brain />);
    expect(screen.getByLabelText('Card, front: Front text. Double tap to reveal.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Flip'));
    expect(screen.getByLabelText('Back: Back text')).toBeTruthy();
  });
  it('LEARN-Cards-12b the Brain file has no digit literal in a row trail', () => {
    const src = (require('fs') as { readFileSync(p: string, e: string): string }).readFileSync(require('path').join(__dirname, '../../src/app/brain.tsx'), 'utf8');
    const rows = src.slice(src.indexOf('<Group rows'));
    expect(rows).not.toMatch(/trail: '[^']*\d/);
  });
});

describe('CardAdd', () => {
  it('LEARN-CardAdd-20 Save with nothing typed buzzes once, saves nothing and shows red lines that clear when fixed', async () => {
    deck();
    await renderScreen(<CardAdd />);
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useCards.getState().cards).toEqual([]);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Add a front').props.style).color).toBe('#b3261e');
    expect(flat(screen.getByText('Add a back').props.style).color).toBe('#b3261e');
    await fireEvent.changeText(screen.getByLabelText('Front'), 'Q');
    expect(screen.queryByText('Add a front')).toBeNull();
    expect(screen.getByText('Add a back')).toBeTruthy();
  });
  it('LEARN-CardAdd-02 a back of spaces says "Add a back"', async () => {
    deck();
    await renderScreen(<CardAdd />);
    await fireEvent.changeText(screen.getByLabelText('Front'), 'Q');
    await fireEvent.changeText(screen.getByLabelText('Back'), '   ');
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Add a back')).toBeTruthy();
    expect(useCards.getState().cards).toEqual([]);
  });
  it('LEARN-CardAdd-03 saving goes back, never to Kids', async () => {
    deck();
    await renderScreen(<CardAdd />);
    await fireEvent.changeText(screen.getByLabelText('Front'), 'Q');
    await fireEvent.changeText(screen.getByLabelText('Back'), 'A');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(JSON.stringify((router.push as jest.Mock).mock.calls)).not.toMatch(/Kids/);
    expect(useCards.getState().cards).toHaveLength(1);
  });
  it('LEARN-CardAdd-04 with no history Save replaces with Cards', async () => {
    (router.canGoBack as jest.Mock).mockReturnValue(false);
    deck();
    await renderScreen(<CardAdd />);
    await fireEvent.changeText(screen.getByLabelText('Front'), 'Q');
    await fireEvent.changeText(screen.getByLabelText('Back'), 'A');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/brain'));
  });
  it('LEARN-CardAdd-05 with no decks Save opens the deck sheet and saves after a deck is made', async () => {
    await renderScreen(<CardAdd />);
    await fireEvent.changeText(screen.getByLabelText('Front'), 'Q');
    await fireEvent.changeText(screen.getByLabelText('Back'), 'A');
    await fireEvent.press(screen.getByText('Save'));
    expect(useCards.getState().cards).toEqual([]);
    await fireEvent.changeText(screen.getByLabelText('New deck'), 'Space');
    await fireEvent.press(screen.getByText('Make deck'));
    await waitFor(() => expect(useCards.getState().cards).toHaveLength(1));
    expect(useCards.getState().cards[0].deckId).toBe(useCards.getState().decks[0].id);
  });
  it('LEARN-CardAdd-06 a deck name that differs only in case is rejected', () => {
    deck('space');
    expect(useCards.getState().addDeck('Space')).toBeNull();
    expect(useCards.getState().decks).toHaveLength(1);
  });
  it('LEARN-CardAdd-07 Cancel with typed text asks first', async () => {
    deck();
    await renderScreen(<CardAdd />);
    await fireEvent.changeText(screen.getByLabelText('Front'), 'Q');
    await fireEvent.press(screen.getByLabelText(/Cancel/));
    expect(screen.getByText('Discard this card?')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });
  it('LEARN-CardAdd-07b Cancel after editing an existing card asks first', async () => {
    const c = card(deck().id, 'Old front');
    params({ id: c.id });
    await renderScreen(<CardAdd />);
    await fireEvent.changeText(screen.getByLabelText('Front'), 'New front');
    await fireEvent.press(screen.getByLabelText(/Cancel/));
    expect(screen.getByText('Discard this card?')).toBeTruthy();
  });
  it('LEARN-CardAdd-08 Cancel with nothing typed closes with no prompt', async () => {
    await renderScreen(<CardAdd />);
    await fireEvent.press(screen.getByLabelText(/Cancel/));
    expect(screen.queryByText('Discard this card?')).toBeNull();
    expect(router.back).toHaveBeenCalled();
  });
  it('LEARN-CardAdd-09 Save and add another clears both sides and keeps the deck', async () => {
    const d = deck();
    await renderScreen(<><CardAdd /><ToastHost /></>);
    await fireEvent.changeText(screen.getByLabelText('Front'), 'Q');
    await fireEvent.changeText(screen.getByLabelText('Back'), 'A');
    await fireEvent.press(screen.getByText('Save and add another'));
    await waitFor(() => expect(useCards.getState().cards).toHaveLength(1));
    expect(screen.getByLabelText('Front').props.value).toBe('');
    expect(screen.getByLabelText('Back').props.value).toBe('');
    expect(screen.getByText(`Deck: ${d.name}`)).toBeTruthy();
  });
  it('LEARN-CardAdd-10 the same front in the same deck asks first', async () => {
    card(deck().id, 'Which planet is the largest?');
    await renderScreen(<CardAdd />);
    await fireEvent.changeText(screen.getByLabelText('Front'), 'which planet is the LARGEST?');
    await fireEvent.changeText(screen.getByLabelText('Back'), 'Jupiter');
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('You already have this one')).toBeTruthy();
    expect(useCards.getState().cards).toHaveLength(1);
    await fireEvent.press(screen.getByText('Save anyway'));
    await waitFor(() => expect(useCards.getState().cards).toHaveLength(2));
  });
  it('LEARN-CardAdd-13 Delete card soft deletes and Undo brings it back', async () => {
    const c = card(deck().id, 'Delete me');
    params({ id: c.id });
    await renderScreen(<><CardAdd /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Delete card'));
    expect(useCards.getState().cards[0].deletedAt).not.toBeNull();
    await fireEvent.press(screen.getByText('Undo'));
    expect(useCards.getState().cards[0].deletedAt).toBeNull();
  });
  it('LEARN-CardAdd-14 a front is capped at 500 characters', async () => {
    await renderScreen(<CardAdd />);
    await fireEvent.changeText(screen.getByLabelText('Front'), 'x'.repeat(600));
    expect(screen.getByLabelText('Front').props.value).toHaveLength(500);
  });
  it('LEARN-CardAdd-16 there is no Read it aloud row before speech ships', async () => {
    await renderScreen(<CardAdd />);
    expect(screen.queryByText('Read it aloud')).toBeNull();
  });
  it('LEARN-CardAdd-13b an unknown id shows not-found, not a blank editor', async () => {
    params({ id: 'nope' });
    await renderScreen(<CardAdd />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });
});

describe('Kid decks', () => {
  const { useKids, empty: kidsEmpty } = require('@/features/kids/store') as typeof import('@/features/kids/store');
  const kid = (flashCards: boolean) => {
    useKids.setState({ ...kidsEmpty(), kids: [{ id: 'k1', name: 'Mira', flashCards, routine: false, routineSteps: [], createdAt: 1, updatedAt: 1, deletedAt: null } as never] });
  };
  beforeEach(() => useKids.setState(kidsEmpty()));

  it('LEARN-CardAdd-19 a card made from Kids goes in that kid\'s deck', async () => {
    kid(true);
    params({ kidId: 'k1' });
    await renderScreen(<CardAdd />);
    await fireEvent.changeText(screen.getByLabelText('Front'), '2 + 2');
    await fireEvent.changeText(screen.getByLabelText('Back'), '4');
    await fireEvent.press(screen.getByText('Save'));
    await fireEvent.changeText(screen.getByLabelText('New deck'), 'Maths');
    await fireEvent.press(screen.getByText('Make deck'));
    await waitFor(() => expect(useCards.getState().cards).toHaveLength(1));
    expect(useCards.getState().decks[0]).toMatchObject({ name: 'Maths', kidId: 'k1' });
  });
  it('LEARN-Cards-23 a kid deck shows on Brain only while the kid has Flash cards on', async () => {
    kid(false);
    const d = useCards.getState().addDeck('Maths', 'k1')!;
    card(d.id, '2 + 2');
    await renderScreen(<Brain />);
    expect(screen.queryByText('2 + 2')).toBeNull();
    kid(true);
    await waitFor(() => expect(screen.getByText('2 + 2')).toBeTruthy());
  });
  it('LEARN-CardAdd-06b a kid deck and your deck may share a name', () => {
    deck('Space');
    expect(useCards.getState().addDeck('Space', 'k1')).not.toBeNull();
  });
});

describe('Word screens count once', () => {
  const Words = (require('@/app/Words') as { default: () => React.ReactElement }).default;
  const Dictionary = (require('@/app/Dictionary') as { default: () => React.ReactElement }).default;
  const { useWords, empty: wordsEmpty } = require('@/features/words/store') as typeof import('@/features/words/store');
  it('LEARN-Words-21 headers and counts never repeat the number ("3 new words a day", "1 word saved")', async () => {
    useWords.setState(wordsEmpty());
    useWords.getState().toggleSave('Laconic');
    await renderScreen(<Words />);
    expect(screen.getByText('3 new words a day')).toBeTruthy();
    expect(screen.getByText('1 word ready')).toBeTruthy();
    await renderScreen(<Dictionary />);
    expect(screen.getByText('1 word saved')).toBeTruthy();
  });
});
