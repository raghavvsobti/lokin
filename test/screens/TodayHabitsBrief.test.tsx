import Brief from '@/app/Brief';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { renderScreen, screen } from '../render';

jest.mock('@/features/today/brief', () => ({
  ...jest.requireActual('@/features/today/brief'),
  buildBrief: () => ({
    title: 'Good morning', sub: '', cta: { label: "Let's go", to: 'Main' },
    lines: [{ id: 'M2', text: 'Gym at 7:00.' }, { id: 'M3', text: 'Gym at 7:00.' }],
  }),
}));

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
});

describe('Brief lines', () => {
  it('TODAY-Brief-24 two lines with the same text both show and React raises no key warning', async () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await renderScreen(<Brief />);
    expect(screen.getAllByText('Gym at 7:00.')).toHaveLength(2);
    const keyWarnings = err.mock.calls.filter((c) => String(c[0]).includes('same key') || String(c[0]).includes('unique "key"'));
    expect(keyWarnings).toHaveLength(0);
    err.mockRestore();
  });
});
