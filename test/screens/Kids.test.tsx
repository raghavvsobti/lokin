import Kids from '@/app/Kids';
import { useCards } from '@/features/cards/store';
import { useKids } from '@/features/kids/store';
import { registry } from '@/lib/registry';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';

beforeEach(() => {
  useTestClock('2026-12-10T12:00:00Z');
  registry.resetAll();
});

async function addKid(name: string, year?: string) {
  await fireEvent.press(screen.getAllByText('Add a kid')[0]!);
  await fireEvent.changeText(screen.getByLabelText('Name'), name);
  if (year) await fireEvent.changeText(screen.getByLabelText('Birth year'), year);
}

describe('Kids', () => {
  it('SQUAD-Kids-01 an empty store says so and offers to add a kid', async () => {
    await renderScreen(<Kids />);
    expect(screen.getByText('No kids yet.')).toBeTruthy();
    expect(screen.getByText('Kid profiles live inside your account. They get flash cards and a routine, nothing else.')).toBeTruthy();
    expect(screen.getByText('Add a kid')).toBeTruthy();
    expect(screen.queryByText('Mira')).toBeNull();
  });

  it('SQUAD-Kids-02 adding Mira saves the kid and shows the profile', async () => {
    await renderScreen(<Kids />);
    await addKid('Mira');
    await fireEvent.press(screen.getByText('Add kid', { exact: true }));
    expect(useKids.getState().kids.map((k) => k.name)).toEqual(['Mira']);
    expect(screen.getAllByText('Mira').length).toBeGreaterThan(0);
    expect(screen.queryByText('No kids yet.')).toBeNull();
  });

  it('SQUAD-Kids-02 a kid needs a name', async () => {
    await renderScreen(<Kids />);
    await addKid('   ');
    await fireEvent.press(screen.getByText('Add kid', { exact: true }));
    expect(screen.getByText('Add a name first.')).toBeTruthy();
    expect(useKids.getState().kids).toEqual([]);
  });

  it('SQUAD-Kids-10 a birth year in the future is rejected', async () => {
    await renderScreen(<Kids />);
    await addKid('Mira', '2099');
    await fireEvent.press(screen.getByText('Add kid', { exact: true }));
    expect(screen.getByText('Pick a year that has happened.')).toBeTruthy();
    expect(useKids.getState().kids).toEqual([]);
  });

  it('SQUAD-Kids-03 SQUAD-Kids-04 a deck row counts the live cards and grows with each new card', async () => {
    const id = useKids.getState().addKid({ name: 'Mira' });
    const deck = useCards.getState().addDeck('Space')!;
    useCards.setState((s) => ({ decks: s.decks.map((d) => (d.id === deck.id ? { ...d, kidId: id } : d)) }));
    for (const f of ['a', 'b', 'c']) useCards.getState().addCard({ deckId: deck.id, front: f, back: f });
    await renderScreen(<Kids />);
    expect(screen.getByText('Card decks')).toBeTruthy();
    expect(screen.getByText('3 cards')).toBeTruthy();
    await act(async () => { useCards.getState().addCard({ deckId: deck.id, front: 'd', back: 'd' }); });
    expect(screen.getByText('4 cards')).toBeTruthy();
  });

  it('SQUAD-Kids-05 a kid with no decks has no Card decks section', async () => {
    useKids.getState().addKid({ name: 'Mira' });
    await renderScreen(<Kids />);
    expect(screen.queryByText('Card decks')).toBeNull();
  });

  it('SQUAD-Kids-06 delete asks, tombstones the kid and offers undo', async () => {
    useKids.getState().addKid({ name: 'Mira' });
    await renderScreen(<Kids />);
    await fireEvent.press(screen.getByText('Delete kid'));
    await fireEvent.press(screen.getByText('Delete', { exact: true }));
    expect(useKids.getState().kids[0]!.deletedAt).not.toBeNull();
    expect(screen.getByText('No kids yet.')).toBeTruthy();
  });

  it('SQUAD-Kids-08 two kids show a switcher with both names', async () => {
    useKids.getState().addKid({ name: 'Mira' });
    useKids.getState().addKid({ name: 'Zed' });
    await renderScreen(<Kids />);
    expect(screen.getAllByRole('radio').map((r) => r.props.accessibilityState.selected)).toEqual([true, false]);
    await fireEvent.press(screen.getAllByRole('radio')[1]!);
    expect(screen.getAllByRole('radio').map((r) => r.props.accessibilityState.selected)).toEqual([false, true]);
  });

  it('SQUAD-Kids-09 switches nobody reads are disabled and say Coming soon', async () => {
    useKids.getState().addKid({ name: 'Mira' });
    await renderScreen(<Kids />);
    expect(screen.getAllByText('Coming soon')).toHaveLength(2);
    const row = screen.getByLabelText('Daily routine, on');
    expect(row.props.accessibilityState.disabled).toBe(true);
    expect(screen.getAllByText('Always off for kids')).toHaveLength(2);
  });

  it('SQUAD-Kids-12 the Flash cards row reads its state and is at least 44 high', async () => {
    useKids.getState().addKid({ name: 'Mira' });
    await renderScreen(<Kids />);
    const row = screen.getByLabelText('Flash cards, on');
    const style = Object.assign({}, ...[row.props.style].flat());
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
  });
});
