import { router } from 'expo-router';

import Brain from '@/app/brain';
import Report from '@/app/Report';
import { useCards, empty as cardsEmpty } from '@/features/cards/store';
import { compute } from '@/features/recap/compute';
import { useRecap, empty as recapEmpty, type RecapSnapshot } from '@/features/recap/store';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

function snap(): RecapSnapshot {
  const c = compute({
    period: 'Week', startDay: '2026-11-30', endDay: '2026-12-06', days: 7, habitExpected: 100, habitDone: 91, activeDays: 6,
    habitMisses: [{ id: 'gym', name: 'Gym', missed: 4, expected: 5 }], gymSessions: 2, pagesRead: null, journalPages: null,
    prev: { habitRate: 80, gym: 1, pages: null, journal: null, waterAvgMl: null },
  });
  return { id: 'snap-d', createdAt: 1, updatedAt: 1, deletedAt: null, period: 'Week', startDay: '2026-11-30', endDay: '2026-12-06', scheduledFor: atMin('2026-12-06', 1200), deliveredAt: null, seenAt: null, interstitialShownAt: null, plans: {}, ...c };
}

beforeEach(async () => {
  await registry.whenHydrated();
  useCards.setState(cardsEmpty());
  useRecap.setState(recapEmpty());
  jest.clearAllMocks();
  useTestClock('2026-12-10T10:00');
});

describe('Report journey', () => {
  it('LEARN-Report-101 the recap shows what changed against last week and one action that opens the right screen', async () => {
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<><Report /><ToastHost /></>);
    expect(screen.getByText('Versus last week')).toBeTruthy();
    expect(screen.getByText('Up 11 points on last week')).toBeTruthy();
    expect(screen.getByText('Do this first')).toBeTruthy();
    await fireEvent.press(screen.getByText('Open your habits'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Streak' }));
  });
  it('LEARN-Report-102 an old stored recap without moves or action still opens', async () => {
    const old = { ...snap(), moves: undefined, action: undefined } as RecapSnapshot;
    useRecap.setState({ snapshots: [old] });
    await renderScreen(<Report />);
    expect(screen.queryByText('Versus last week')).toBeNull();
    expect(screen.queryByText('Do this first')).toBeNull();
    expect(screen.getByText('Went well')).toBeTruthy();
  });
});

describe('Cards review end', () => {
  it('LEARN-Cards-30 finishing the last card says how many you did and what is due next', async () => {
    const deck = useCards.getState().addDeck('Space')!;
    useCards.getState().addCard({ deckId: deck.id, front: 'Which planet has rings?', back: 'Saturn' });
    await renderScreen(<><Brain /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Flip'));
    await fireEvent.press(screen.getByText('Easy'));
    await waitFor(() => expect(screen.getByText('1 reviewed today')).toBeTruthy());
    expect(screen.getByText('Nothing due. Nice.')).toBeTruthy();
    expect(screen.getByText(/Next one is due in 7 days/)).toBeTruthy();
  });
  it('LEARN-Cards-31 after the last card the hero offers a way to add more', async () => {
    const deck = useCards.getState().addDeck('Space')!;
    useCards.getState().addCard({ deckId: deck.id, front: 'Which planet has rings?', back: 'Saturn' });
    await renderScreen(<><Brain /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Flip'));
    await fireEvent.press(screen.getByText('Kinda'));
    await waitFor(() => expect(screen.getByText('Add another card')).toBeTruthy());
    await fireEvent.press(screen.getByText('Add another card'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/CardAdd' }));
  });
});
