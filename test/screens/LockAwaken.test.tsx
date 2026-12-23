import { act, fireEvent, screen } from '@testing-library/react-native';

import { AwakeningLock, FIGURE_LABEL } from '@/ui/lock/awakening';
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
    expect(screen.getByLabelText(FIGURE_LABEL)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('Unlock')); });
    expect(onPin).toHaveBeenCalled();
    quiet.mockRestore();
  });

  it('LOCK-28 the picture is a button: touching him asks for the finger, or the PIN where there is no finger', async () => {
    const onBio = jest.fn();
    const onPin = jest.fn();
    const view = await renderScreen(<AwakeningLock name="" bio asking={false} onBio={onBio} onPin={onPin} />);
    await act(async () => { fireEvent.press(screen.getByTestId('lock-figure')); });
    expect(onBio).toHaveBeenCalledTimes(1);
    expect(onPin).not.toHaveBeenCalled();
    await act(async () => { view.rerender(<AwakeningLock name="" bio={false} asking={false} onBio={onBio} onPin={onPin} />); });
    await act(async () => { fireEvent.press(screen.getByTestId('lock-figure')); });
    expect(onPin).toHaveBeenCalledTimes(1);
  });

  it('LOCK-29 a try that comes back without opening says so, then lets the line go', async () => {
    jest.useFakeTimers();
    try {
      const props = { name: '', bio: true, onBio: () => {}, onPin: () => {} };
      const view = await renderScreen(<AwakeningLock {...props} asking />);
      expect(screen.getByText(/^(Touch the sensor|Look at your iPhone)$/)).toBeTruthy();
      expect(screen.queryByText('Still locked. Tap to try again.')).toBeNull();
      await act(async () => { view.rerender(<AwakeningLock {...props} asking={false} />); });
      expect(screen.getByText('Still locked. Tap to try again.')).toBeTruthy();
      await act(async () => { jest.advanceTimersByTime(4000); });
      expect(screen.queryByText('Still locked. Tap to try again.')).toBeNull();
      expect(screen.getByText(/^Tap to use (your fingerprint|Face ID)$/)).toBeTruthy();
    } finally { jest.useRealTimers(); }
  });

  it('LOCK-30 a try that opens never says Still locked, and tells a screen reader it is open', async () => {
    const props = { name: '', bio: true, onBio: () => {}, onPin: () => {} };
    const view = await renderScreen(<AwakeningLock {...props} asking />);
    await act(async () => { view.rerender(<AwakeningLock {...props} asking={false} opening onOpened={() => {}} />); });
    expect(screen.queryByText('Still locked. Tap to try again.')).toBeNull();
    expect(screen.getByText('Unlocked')).toBeTruthy();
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
    expect(screen.getByLabelText(look === 'bodhi' ? FIGURE_LABEL : 'A figure meditating on a lotus')).toBeTruthy();
    expect(screen.getByLabelText('Unlock')).toBeTruthy();
  });
});
