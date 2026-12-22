import { screen } from '@testing-library/react-native';

import { LOCK_LOOKS, sceneAt } from '@/ui/lock/scenes';
import { LockScreen, OPEN_MS } from '@/ui/lock-screen';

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

  it('LOCK-22 the look: a picked scene holds, and Time of day follows the clock', () => {
    expect(LOCK_LOOKS).toContain('classic');
    expect(sceneAt('night', 12)).toBe('night');
    expect(sceneAt('gold', 2)).toBe('gold');
    expect(sceneAt('sunrise', 23)).toBe('dawn');
    expect([6, 12, 18, 23, 3].map((h) => sceneAt('auto', h))).toEqual(['dawn', 'gold', 'dusk', 'night', 'night']);
  });

  it('LOCK-23 the open is under a second', () => { expect(OPEN_MS).toBeLessThan(1000); });

  it.each(LOCK_LOOKS)('LOCK-24 the %s look draws the statue and the unlock button', async (look) => {
    await renderScreen(<LockScreen name="" bio={false} asking={false} onBio={() => {}} onPin={() => {}} look={look} />);
    expect(screen.getByLabelText('A figure meditating on a lotus')).toBeTruthy();
    expect(screen.getByLabelText('Unlock')).toBeTruthy();
  });
});
