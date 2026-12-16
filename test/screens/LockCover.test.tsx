import { act, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { setLockCover } from '@/lib/lock';
import { Sheet } from '@/ui';

import { renderScreen } from '../render';

describe('dialogs never sit on the lock', () => {
  afterEach(() => act(() => setLockCover(false)));

  it('LOCK-30 an open sheet hides while the lock shows, and comes back after unlock', async () => {
    await renderScreen(<Sheet open onClose={() => {}} title="A dialog"><Text>Inside</Text></Sheet>);
    expect(screen.getByText('Inside')).toBeTruthy();
    await act(() => setLockCover(true));
    expect(screen.queryByText('Inside')).toBeNull();
    await act(() => setLockCover(false));
    expect(screen.getByText('Inside')).toBeTruthy();
  });
});
