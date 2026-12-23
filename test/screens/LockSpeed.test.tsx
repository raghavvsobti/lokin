import { act, fireEvent, screen } from '@testing-library/react-native';

import { LockLookSheet } from '@/features/shell/LockLook';
import { useSettings } from '@/lib/settings';
import { LOCK_LOOKS, PACE } from '@/ui/lock/scenes';
import { LockScreen } from '@/ui/lock-screen';

import { renderScreen } from '../render';

describe('the unlock speed', () => {
  it('LOCK-31 the look sheet picks Fast, Normal or Slow, and Normal is the default', async () => {
    expect(useSettings.getState().lockSpeed).toBe('normal');
    await renderScreen(<LockLookSheet open onClose={() => {}} />);
    expect(screen.getByText('Unlock speed')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Slow')); });
    expect(useSettings.getState().lockSpeed).toBe('slow');
    await act(async () => { fireEvent.press(screen.getByText('Fast')); });
    expect(useSettings.getState().lockSpeed).toBe('fast');
  });

  it('LOCK-32 fast is shorter than normal, slow is longer', () => {
    expect(PACE.fast).toBeLessThan(PACE.normal);
    expect(PACE.slow).toBeGreaterThan(PACE.normal);
    expect(PACE.normal).toBe(1);
  });

  it.each(LOCK_LOOKS)('LOCK-33 the %s look opens at any speed', async (look) => {
    await renderScreen(<LockScreen name="" bio={false} asking={false} onBio={() => {}} onPin={() => {}} look={look} pace={PACE.slow} opening onOpened={() => {}} />);
    expect(screen.getByTestId('lock-opening')).toBeTruthy();
  });
});
