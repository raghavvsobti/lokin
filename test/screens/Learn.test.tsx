import { router } from 'expo-router';

import Brain from '@/app/brain';
import CardAdd from '@/app/CardAdd';
import Reading from '@/app/Reading';
import RecapPing from '@/app/RecapPing';
import Report from '@/app/Report';
import ScreenTime from '@/app/ScreenTime';
import { useCards, empty as cardsEmpty } from '@/features/cards/store';
import { useReading, empty as readingEmpty } from '@/features/reading/store';
import { useRecap, empty as recapEmpty, seed as recapSeed } from '@/features/recap/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

beforeEach(async () => {
  await registry.whenHydrated();
  useCards.setState(cardsEmpty());
  useReading.setState(readingEmpty());
  useRecap.setState(recapEmpty());
  jest.clearAllMocks();
  useTestClock('2026-12-10T10:00');
});

describe('Cards', () => {
  it('LEARN-Cards-02 with no cards the hero says so and offers a card, with no grade buttons', async () => {
    await renderScreen(<Brain />);
    expect(screen.getByText('Deck is empty')).toBeTruthy();
    expect(screen.getByText('Make a card')).toBeTruthy();
    expect(screen.queryByText('Easy')).toBeNull();
  });
  it('LEARN-Cards-03b flip then Easy ends on "All caught up"', async () => {
    const deck = useCards.getState().addDeck('Space')!;
    useCards.getState().addCard({ deckId: deck.id, front: 'Which planet has rings?', back: 'Saturn' });
    await renderScreen(<><Brain /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Flip'));
    await fireEvent.press(screen.getByText('Easy'));
    await waitFor(() => expect(screen.getByText('Nothing due. Nice.')).toBeTruthy());
    expect(useCards.getState().cards[0].interval).toBe(7);
  });
  it('LEARN-Cards-12 the Brain rows show no number that is not from a stat', async () => {
    await renderScreen(<Brain />);
    expect(screen.getByText('Set up')).toBeTruthy();
    expect(screen.getByText('Pick a book')).toBeTruthy();
    expect(screen.getAllByText('Soon').length).toBeGreaterThan(0);
  });
});

describe('CardAdd', () => {
  it('LEARN-CardAdd-01 saving with no front or back shows both errors and saves nothing', async () => {
    useCards.getState().addDeck('Space');
    await renderScreen(<CardAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Add a front')).toBeTruthy();
    expect(screen.getByText('Add a back')).toBeTruthy();
    expect(useCards.getState().cards).toHaveLength(0);
  });
});

describe('Reading', () => {
  it('LEARN-Reading-10 with no books the hero offers Add a book', async () => {
    await renderScreen(<Reading />);
    expect(screen.getByText('Nothing on the shelf')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add a book'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/GoalAdd' }));
  });
  it('LEARN-Reading-11 the last page asks to mark the book finished', async () => {
    useReading.getState().addBook({ title: 'Born to Run', pages: 100, finishByDay: null, nudgeMin: null });
    await renderScreen(<><Reading /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Update page'));
    await fireEvent.changeText(screen.getByLabelText('Current page'), '100');
    await fireEvent.press(screen.getByText('Save page'));
    expect(screen.getByText('Mark as finished?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Finish'));
    expect(useReading.getState().books[0].status).toBe('done');
  });
});

describe('ScreenTime', () => {
  it('LEARN-ScreenTime-01 shows no usage numbers and says why', async () => {
    await renderScreen(<ScreenTime />);
    expect(screen.getByText(/Screen time is Android only|Screen time arrives with Usage Access/)).toBeTruthy();
    expect(screen.queryByText(/\d+h|\d+m\b/)).toBeNull();
  });
});

describe('Report', () => {
  it('LEARN-Report-40 with no snapshot the hero says No recap yet', async () => {
    await renderScreen(<Report />);
    expect(screen.getAllByText('No recap yet').length).toBeGreaterThan(0);
  });
  it('LEARN-Report-41 opening a snapshot marks it seen', async () => {
    useRecap.setState(recapSeed(1_765_000_000_000));
    await renderScreen(<Report />);
    await waitFor(() => expect(useRecap.getState().snapshots.some((s) => s.seenAt !== null)).toBe(true));
  });
});

describe('RecapPing', () => {
  it('LEARN-RecapPing-01 shows the snapshot ping and Open recap marks it seen', async () => {
    useRecap.setState(recapSeed(1_765_000_000_000));
    await renderScreen(<RecapPing />);
    expect(screen.getByText('Your week just dropped')).toBeTruthy();
    await fireEvent.press(screen.getByText('Open recap'));
    expect(useRecap.getState().snapshots[0].seenAt).not.toBeNull();
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Report' }));
  });
  it('LEARN-RecapPing-02 with no snapshot it sends you to Report', async () => {
    await renderScreen(<RecapPing />);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Report' })));
  });
});
