import { screen } from '@testing-library/react-native';

import { UsageCard } from '@/features/usage/UsageCard';
import { useUsage } from '@/features/usage/store';
import { clock } from '@/lib/time';

import { renderScreen } from '../render';

it('USE-07 the profile card shows the run, the best, the total and the right weekday under today', async () => {
  // Wednesday 16 December 2026, noon UTC.
  clock.set(Date.UTC(2026, 11, 16, 12));
  useUsage.setState({ days: ['2026-12-14', '2026-12-15', '2026-12-16'], best: 9, total: 40 });
  await renderScreen(<UsageCard />);
  expect(screen.getByText('3 days')).toBeTruthy();
  expect(screen.getByText('9 days')).toBeTruthy();
  expect(screen.getByText('40')).toBeTruthy();
  expect(screen.getByLabelText('App streak. 3 days in a row. Best 9 days. 40 days in all.')).toBeTruthy();
  // The last of the seven labels belongs to today.
  expect(screen.getAllByText(/^(Mo|Tu|We|Th|Fr|Sa|Su)$/).pop()?.props.children).toBe('We');
  clock.set(null);
});
