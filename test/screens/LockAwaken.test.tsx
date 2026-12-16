import { screen } from '@testing-library/react-native';

import { LockScreen } from '@/ui/lock-screen';

import { renderScreen } from '../render';

describe('the meditation lock', () => {
  it('LOCK-20 locked: the figure, the greeting and the unlock button show', async () => {
    await renderScreen(<LockScreen name="Raghav" bio asking={false} onBio={() => {}} onPin={() => {}} />);
    expect(screen.getByTestId('lock-screen')).toBeTruthy();
    expect(screen.getByLabelText('A figure meditating on a lotus')).toBeTruthy();
    expect(screen.getByLabelText(/^Unlock with/)).toBeTruthy();
    expect(screen.getByText('Use phone PIN instead')).toBeTruthy();
  });

  it('LOCK-21 opening: the awakening plays with no controls, and nothing under it is blocked', async () => {
    await renderScreen(<LockScreen name="Raghav" bio asking={false} onBio={() => {}} onPin={() => {}} opening onOpened={() => {}} />);
    const cover = screen.getByTestId('lock-opening');
    expect(cover.props.pointerEvents).toBe('none');
    expect(screen.queryByLabelText(/^Unlock with/)).toBeNull();
    expect(screen.queryByText('Use phone PIN instead')).toBeNull();
    expect(screen.queryByTestId('lock-screen')).toBeNull();
  });
});
