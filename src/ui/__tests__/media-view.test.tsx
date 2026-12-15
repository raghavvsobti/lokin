import { AudioController, setAudioForTests, type AudioPort, type PlayerStatus } from '@/features/zen/audio';
import type { MediaRef } from '@/lib/media';
import { act, fireEvent, renderScreen, screen } from '../../../test/render';
import { MediaStrip, MediaView, mediaLabel } from '../media-view';

const mockPlayer = {
  currentTime: 0, duration: 42, playing: false, timeUpdateEventInterval: 0,
  play: jest.fn(() => { mockPlayer.playing = true; mockPlayer.emit('playingChange', { isPlaying: true }); }),
  pause: jest.fn(() => { mockPlayer.playing = false; mockPlayer.emit('playingChange', { isPlaying: false }); }),
  listeners: {} as Record<string, ((e: unknown) => void)[]>,
  addListener(name: string, fn: (e: unknown) => void) { (this.listeners[name] ??= []).push(fn); return { remove: () => { this.listeners[name] = (this.listeners[name] ?? []).filter((x) => x !== fn); } }; },
  emit(name: string, e: unknown) { (this.listeners[name] ?? []).forEach((fn) => fn(e)); },
};
jest.mock('expo-video', () => {
  const { View } = require('react-native');
  return { useVideoPlayer: () => mockPlayer, VideoView: (p: Record<string, unknown>) => <View testID="video-view" {...p} /> };
});

const ref = (id: string, kind: MediaRef['kind'], extra: Partial<MediaRef> = {}): MediaRef =>
  ({ id, path: `media/memories/${id}.${kind === 'video' ? 'mp4' : kind === 'audio' ? 'm4a' : 'jpg'}`, kind, mime: 'x/y', bytes: 10, createdAt: 1, ...extra });
const p1 = ref('p1', 'photo', { w: 800, h: 600 });
const v1 = ref('v1', 'video', { durationMs: 42_000 });
const p2 = ref('p2', 'photo');
const settle = () => act(async () => { for (let i = 0; i < 8; i += 1) await Promise.resolve(); });
const hold = (fn: () => unknown) => act(async () => { fn(); for (let i = 0; i < 8; i += 1) await Promise.resolve(); });
const grant = (x: number) => ({ nativeEvent: { locationX: x, pageX: x } });

beforeEach(() => { mockPlayer.currentTime = 0; mockPlayer.playing = false; mockPlayer.listeners = {}; mockPlayer.play.mockClear(); mockPlayer.pause.mockClear(); });

describe('MEDIA MediaView and MediaStrip', () => {
  it('MEDIA-13 tiles are labelled by kind, position and length', async () => {
    expect(mediaLabel(p1, 0, 3)).toBe('Photo 1 of 3');
    expect(mediaLabel(v1, 1, 3)).toBe('Video, 0:42, 2 of 3');
    expect(mediaLabel(p1, 0, 1)).toBe('Photo');
    await renderScreen(<MediaStrip items={[p1, v1, p2]} />);
    expect(screen.getByLabelText('Photo 1 of 3')).toBeTruthy();
    expect(screen.getByLabelText('Video, 0:42, 2 of 3')).toBeTruthy();
    expect(screen.getByLabelText('Photo 3 of 3')).toBeTruthy();
  });

  it('MEDIA-14 a video tile is a dark tile with the length, tiles are at least 72 high even when asked smaller', async () => {
    await renderScreen(<MediaStrip items={[v1]} size={40} onAdd={() => undefined} />);
    expect(screen.getByText('0:42')).toBeTruthy();
    const flat = (s: unknown): Record<string, unknown> => Object.assign({}, ...[s].flat(3).filter(Boolean));
    const tile = screen.getByLabelText('Video, 0:42');
    expect(flat(tile.props.style).height).toBeGreaterThanOrEqual(72);
    expect(flat(screen.getByLabelText('Add photo or video').props.style).height).toBeGreaterThanOrEqual(72);
  });

  it('MEDIA-15 the Add tile calls back and a remove button per tile hands back that item', async () => {
    const onAdd = jest.fn();
    const onRemove = jest.fn();
    await renderScreen(<MediaStrip items={[p1, v1]} onAdd={onAdd} onRemove={onRemove} />);
    await fireEvent.press(screen.getByLabelText('Add photo or video'));
    expect(onAdd).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByLabelText('Remove video, 0:42, 2 of 2'));
    expect(onRemove).toHaveBeenCalledWith(v1);
    expect(screen.getByLabelText('Remove photo 1 of 2')).toBeTruthy();
  });

  it('MEDIA-16 without onAdd or onRemove there is no Add tile and no remove button', async () => {
    await renderScreen(<MediaStrip items={[p1]} />);
    expect(screen.queryByLabelText('Add photo or video')).toBeNull();
    expect(screen.queryByLabelText(/^Remove/)).toBeNull();
  });

  it('MEDIA-17 tapping a photo opens the viewer, the arrows move through the list and Close leaves', async () => {
    await renderScreen(<MediaStrip items={[p1, p2]} />);
    await fireEvent.press(screen.getByLabelText('Photo 1 of 2'));
    expect(screen.getByText('1 of 2')).toBeTruthy();
    expect(screen.queryByLabelText('Previous')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Next'));
    expect(screen.getByText('2 of 2')).toBeTruthy();
    expect(screen.queryByLabelText('Next')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Previous'));
    expect(screen.getByText('1 of 2')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByText('1 of 2')).toBeNull();
  });

  it('MEDIA-18 a single MediaView opens its photo with no arrows', async () => {
    await renderScreen(<MediaView media={p1} />);
    await fireEvent.press(screen.getByLabelText('Photo'));
    expect(screen.getByLabelText('Close')).toBeTruthy();
    expect(screen.queryByLabelText('Next')).toBeNull();
  });

  it('MEDIA-19 a video opens in the viewer with play, a seek bar and 10 second jumps', async () => {
    await renderScreen(<MediaView media={v1} />);
    await fireEvent.press(screen.getByLabelText('Video, 0:42'));
    expect(screen.getByTestId('video-view')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Play'));
    expect(mockPlayer.play).toHaveBeenCalled();
    expect(screen.getByLabelText('Pause')).toBeTruthy();
    await act(async () => { mockPlayer.currentTime = 20; mockPlayer.emit('timeUpdate', { currentTime: 20 }); });
    expect(screen.getByText('0:20')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Forward 10 seconds'));
    expect(mockPlayer.currentTime).toBe(30);
    await fireEvent.press(screen.getByLabelText('Back 10 seconds'));
    expect(mockPlayer.currentTime).toBe(20);
    await fireEvent.press(screen.getByLabelText('Back 10 seconds'));
    await fireEvent.press(screen.getByLabelText('Back 10 seconds'));
    await fireEvent.press(screen.getByLabelText('Back 10 seconds'));
    expect(mockPlayer.currentTime).toBe(0);
  });

  it('MEDIA-20 dragging the video seek bar seeks the player on release', async () => {
    await renderScreen(<MediaView media={v1} />);
    await fireEvent.press(screen.getByLabelText('Video, 0:42'));
    const track = screen.getByTestId('scrubber-track');
    await fireEvent(track, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 420, height: 44 } } });
    await fireEvent(track, 'responderGrant', grant(210));
    await fireEvent(track, 'responderRelease', grant(210));
    expect(mockPlayer.currentTime).toBe(21);
  });
});

describe('MEDIA audio row', () => {
  function fakePort() {
    const subs = new Set<(s: PlayerStatus) => void>();
    const log = { plays: 0, pauses: 0, seeks: [] as number[] };
    let status: PlayerStatus = { playing: false, currentTime: 0, duration: 100, isLoaded: true, isBuffering: false, didJustFinish: false };
    const port: AudioPort = {
      createPlayer: () => ({
        play: () => { log.plays += 1; }, pause: () => { log.pauses += 1; }, setVolume: () => undefined, setLockScreen: () => undefined, remove: () => undefined,
        seekTo: (s) => { log.seeks.push(s); },
        onStatus: (cb) => { subs.add(cb); cb(status); return () => subs.delete(cb); },
      }),
      setMode: async () => undefined, micPermission: async () => 'granted', onInterruption: () => () => undefined,
    };
    return { port, log, push: (s: Partial<PlayerStatus>) => { status = { ...status, ...s }; subs.forEach((fn) => fn(status)); } };
  }
  const a1 = ref('a1', 'audio', { secs: 100, name: 'Voice note' });
  afterEach(async () => { await screen.unmount(); setAudioForTests(null); });

  it('MEDIA-21 an audio ref is a row with Play and a seek bar, Play starts the player and shows Pause', async () => {
    const f = fakePort();
    setAudioForTests(new AudioController(f.port));
    await renderScreen(<MediaView media={a1} />);
    expect(screen.getByText('Voice note')).toBeTruthy();
    expect(screen.getByText('-1:40')).toBeTruthy();
    await hold(() => fireEvent.press(screen.getByLabelText('Play')));
    expect(f.log.plays).toBe(1);
    await act(async () => { f.push({ playing: true, currentTime: 25 }); });
    expect(screen.getByLabelText('Pause')).toBeTruthy();
    expect(screen.getByText('0:25')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Pause'));
    await settle();
    expect(f.log.pauses).toBe(1);
  });

  it('MEDIA-22 dragging the audio seek bar seeks forward and backward on release', async () => {
    const f = fakePort();
    setAudioForTests(new AudioController(f.port));
    await renderScreen(<MediaView media={a1} />);
    const track = screen.getByTestId('scrubber-track');
    await fireEvent(track, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 44 } } });
    await fireEvent(track, 'responderGrant', grant(150));
    await hold(() => fireEvent(track, 'responderRelease', grant(150)));
    await fireEvent(track, 'responderGrant', grant(50));
    await hold(() => fireEvent(track, 'responderRelease', grant(50)));
    expect(f.log.seeks).toEqual([75, 25]);
  });
});
