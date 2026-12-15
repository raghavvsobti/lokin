import { fireEvent, renderScreen, screen } from '../../../test/render';
import { Scrubber, clockText, remainingText, spokenClock } from '../scrubber';

const bar = () => screen.getByRole('adjustable');
const track = () => screen.getByTestId('scrubber-track');
const grant = (x: number) => ({ nativeEvent: { locationX: x, pageX: x } });

async function setup(props: Partial<Parameters<typeof Scrubber>[0]> = {}) {
  const fns = { onSeek: jest.fn(), onScrubStart: jest.fn(), onScrubEnd: jest.fn() };
  await renderScreen(<Scrubber time={65} duration={285} {...fns} {...props} />);
  await fireEvent(track(), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 44 } } });
  return fns;
}

describe('SCRUB scrubber', () => {
  it('SCRUB-01 shows elapsed on the left and remaining on the right', async () => {
    await setup();
    expect(screen.getByText('1:05')).toBeTruthy();
    expect(screen.getByText('-3:40')).toBeTruthy();
    expect(clockText(65)).toBe('1:05');
    expect(remainingText(285, 65)).toBe('-3:40');
    expect(clockText(3725)).toBe('1:02:05');
    expect(clockText(-4)).toBe('0:00');
  });

  it('SCRUB-02 dragging shows the dragged time and seeks only on release', async () => {
    const { onSeek, onScrubStart, onScrubEnd } = await setup({ time: 0, duration: 200 });
    await fireEvent(track(), 'responderGrant', grant(50));
    expect(onScrubStart).toHaveBeenCalledTimes(1);
    expect(screen.getByText('0:50')).toBeTruthy();
    await fireEvent(track(), 'responderMove', grant(150));
    expect(screen.getByText('2:30')).toBeTruthy();
    expect(screen.getByText('-0:50')).toBeTruthy();
    expect(onSeek).not.toHaveBeenCalled();
    await fireEvent(track(), 'responderRelease', grant(150));
    expect(onSeek).toHaveBeenCalledTimes(1);
    expect(onSeek).toHaveBeenCalledWith(150);
    expect(onScrubEnd).toHaveBeenCalledTimes(1);
    expect(screen.getByText('0:00')).toBeTruthy();
  });

  it('SCRUB-03 a tap seeks to that point', async () => {
    const { onSeek } = await setup({ time: 0, duration: 200 });
    await fireEvent(track(), 'responderGrant', grant(100));
    await fireEvent(track(), 'responderRelease', grant(100));
    expect(onSeek).toHaveBeenCalledWith(100);
  });

  it('SCRUB-04 dragging past either end stays inside the track', async () => {
    const { onSeek } = await setup({ time: 10, duration: 200 });
    await fireEvent(track(), 'responderGrant', grant(-30));
    await fireEvent(track(), 'responderRelease', grant(-30));
    await fireEvent(track(), 'responderGrant', grant(900));
    await fireEvent(track(), 'responderRelease', grant(900));
    expect(onSeek.mock.calls).toEqual([[0], [200]]);
  });

  it('SCRUB-05 a cancelled drag does not seek', async () => {
    const { onSeek, onScrubEnd } = await setup({ time: 0, duration: 200 });
    await fireEvent(track(), 'responderGrant', grant(100));
    await fireEvent(track(), 'responderTerminate', grant(100));
    expect(onSeek).not.toHaveBeenCalled();
    expect(onScrubEnd).toHaveBeenCalledTimes(1);
  });

  it('SCRUB-06 is adjustable with a spoken value, and increment and decrement move 15 seconds', async () => {
    const { onSeek } = await setup({ time: 65, duration: 265 });
    expect(bar().props.accessibilityValue).toEqual({ min: 0, max: 265, now: 65, text: '1 minute 5 seconds of 4 minutes 25 seconds' });
    expect(spokenClock(65)).toBe('1 minute 5 seconds');
    await fireEvent(bar(), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    await fireEvent(bar(), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onSeek.mock.calls).toEqual([[80], [50]]);
  });

  it('SCRUB-07 increment and decrement stop at the ends', async () => {
    const { onSeek } = await setup({ time: 5, duration: 10 });
    await fireEvent(bar(), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    await fireEvent(bar(), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onSeek.mock.calls).toEqual([[0], [10]]);
  });

  it('SCRUB-08 the touch area is at least 44 high and the thumb at least 28', async () => {
    await setup();
    const flat = (s: unknown): Record<string, number> => Object.assign({}, ...[s].flat(3).filter(Boolean));
    expect(flat(track().props.style).height).toBeGreaterThanOrEqual(44);
    expect(flat(screen.getByTestId('scrubber-thumb').props.style).height).toBeGreaterThanOrEqual(28);
  });

  it('SCRUB-09 with no length it shows 0:00 and does not seek', async () => {
    const { onSeek } = await setup({ time: 0, duration: 0 });
    await fireEvent(track(), 'responderGrant', grant(100));
    await fireEvent(track(), 'responderRelease', grant(100));
    expect(onSeek).not.toHaveBeenCalled();
    expect(screen.getAllByText('0:00').length).toBeGreaterThan(0);
  });

  it('SCRUB-10 with no length the step actions do nothing and the value max is a number', async () => {
    const { onSeek } = await setup({ time: 0, duration: 0 });
    await fireEvent(bar(), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onSeek).not.toHaveBeenCalled();
    expect(bar().props.accessibilityValue.max).toBe(0);
    await screen.unmount();
    await setup({ time: Number.NaN, duration: Number.NaN });
    const v = bar().props.accessibilityValue;
    expect(Number.isNaN(v.max) || Number.isNaN(v.now)).toBe(false);
  });

  it('SCRUB-11 a time that is not a number reads as zero', () => {
    expect(clockText(Number.NaN)).toBe('0:00');
    expect(clockText(Infinity)).toBe('0:00');
    expect(spokenClock(Number.NaN)).toBe('0 seconds');
    expect(spokenClock(Infinity)).toBe('0 seconds');
  });
});
