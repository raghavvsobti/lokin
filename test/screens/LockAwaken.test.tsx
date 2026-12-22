import { act, fireEvent, screen } from '@testing-library/react-native';

import { AwakeningLock } from '@/ui/lock/awakening';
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

  it('LOCK-21 opening: the awakening plays with no controls, and one tap anywhere skips it', async () => {
    await renderScreen(<LockScreen name="Raghav" bio asking={false} onBio={() => {}} onPin={() => {}} opening onOpened={() => {}} />);
    expect(screen.getByTestId('lock-opening')).toBeTruthy();
    expect(screen.getByLabelText('Skip')).toBeTruthy();
    expect(screen.queryByLabelText(/^Unlock with/)).toBeNull();
    expect(screen.queryByText('Use phone PIN instead')).toBeNull();
    expect(screen.queryByTestId('lock-screen')).toBeNull();
  });

  it.each(['bodhi', 'night'] as const)('LOCK-26 the %s look never shows opened eyes, locked or opening', async (look) => {
    await renderScreen(<LockScreen name="" bio={false} asking={false} onBio={() => {}} onPin={() => {}} look={look} opening onOpened={() => {}} />);
    expect(screen.getByLabelText('Skip')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toContain('eyes');
  });

  it('LOCK-27 a picture that cannot be drawn leaves the still figure and a lock that still opens', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    const Broken = () => { throw new Error('no canvas'); };
    const onPin = jest.fn();
    await renderScreen(<AwakeningLock name="" bio={false} asking={false} onBio={() => {}} onPin={onPin} art={Broken} />);
    expect(screen.getByLabelText('A figure meditating on a lotus')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('Unlock')); });
    expect(onPin).toHaveBeenCalled();
    quiet.mockRestore();
  });

  it('LOCK-25 locked: nothing to skip, so no tap can open it', async () => {
    await renderScreen(<LockScreen name="" bio asking={false} onBio={() => {}} onPin={() => {}} />);
    expect(screen.queryByLabelText('Skip')).toBeNull();
  });

  it('LOCK-22 the look: a picked scene holds, and Time of day follows the clock', () => {
    expect(LOCK_LOOKS).toContain('classic');
    expect(LOCK_LOOKS[0]).toBe('bodhi');
    expect(sceneAt('night', 12)).toBe('night');
    expect(sceneAt('gold', 2)).toBe('gold');
    expect(sceneAt('sunrise', 23)).toBe('dawn');
    expect([6, 12, 18, 23, 3].map((h) => sceneAt('auto', h))).toEqual(['dawn', 'gold', 'dusk', 'night', 'night']);
  });

  it('LOCK-23 the awakening has room to be seen, and is not a wait', () => { expect(OPEN_MS).toBeGreaterThan(2500); expect(OPEN_MS).toBeLessThanOrEqual(4000); });

  it.each(LOCK_LOOKS)('LOCK-24 the %s look draws the statue and the unlock button', async (look) => {
    await renderScreen(<LockScreen name="" bio={false} asking={false} onBio={() => {}} onPin={() => {}} look={look} />);
    expect(screen.getByLabelText('A figure meditating on a lotus')).toBeTruthy();
    expect(screen.getByLabelText('Unlock')).toBeTruthy();
  });
});
