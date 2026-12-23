import { useLockCover } from '@/lib/lock';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVideoPlayer, VideoView } from 'expo-video';

import { audio, type PlayerHandle } from '@/features/zen/audio';
import { mediaExists, onMediaWritten, uriOf, type MediaRef } from '@/lib/media';
import { useTheme } from '@/theme';
import { Icon } from './icon';
import { clockText, Scrubber } from './scrubber';
import { T } from './text';

const TILE = 96;
const MIN_TILE = 72;
const DARK = '#17140f';
const LIGHT = '#fbf8f1';
const X = '<path d="M6 6l12 12M18 6L6 18"/>';

/** Files already found on this phone, so a face that scrolls back in shows on its first frame and does not blink. Still checked again each time. */
const seen = new Map<string, string>();

/**
 * The uri of a stored file once it can be shown, else null. On the web `uriOf` is empty until `mediaExists` has loaded
 * the file, so nothing draws before that. On the phone it resolves at once.
 */
export function useMediaUri(media: MediaRef | undefined): string | null {
  const [ready, setReady] = useState<string | null>(() => (media ? seen.get(`${media.id}:${media.path}`) ?? null : null));
  // Bumped when cloud sync writes this file, so a photo from another device shows once it lands.
  const [arrived, setArrived] = useState(0);
  const key = media ? `${media.id}:${media.path}` : '';
  useEffect(() => {
    if (!media) return undefined;
    const path = media.path;
    return onMediaWritten((p) => { if (p === path) setArrived((n) => n + 1); });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true;
    setReady(seen.get(key) ?? null);
    if (media) mediaExists(media).then((ok) => {
      const uri = ok ? uriOf(media) : null;
      if (uri) seen.set(key, uri); else seen.delete(key);
      if (live) setReady(uri);
    }).catch(() => undefined);
    return () => { live = false; };
  }, [key, arrived]); // eslint-disable-line react-hooks/exhaustive-deps
  return ready;
}

const secsOf = (m: MediaRef): number => (m.durationMs ? m.durationMs / 1000 : (m.secs ?? 0));

/** The label a screen reader hears for one item: `Photo 1 of 3`, `Video, 0:42, 2 of 3`. */
export function mediaLabel(m: MediaRef, index: number, total: number): string {
  const where = total > 1 ? `, ${index + 1} of ${total}` : '';
  if (m.kind === 'video') return `Video${secsOf(m) ? `, ${clockText(secsOf(m))}` : ''}${where}`;
  if (m.kind === 'audio') return `Audio${secsOf(m) ? `, ${clockText(secsOf(m))}` : ''}${where}`;
  return total > 1 ? `Photo ${index + 1} of ${total}` : 'Photo';
}

function PlayShape({ size, color }: { size: number; color: string }) {
  return <Icon d={`<path d="M7 4l13 8-13 8z" fill="${color}" stroke="none"/>`} size={size} />;
}
function PauseShape({ size, color }: { size: number; color: string }) {
  return <Icon d={`<rect x="5" y="4" width="5" height="16" rx="1.5" fill="${color}" stroke="none"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="${color}" stroke="none"/>`} size={size} />;
}

// --- tiles ----------------------------------------------------------------------------------

function Tile({ media, size, label, onPress }: { media: MediaRef; size: number; label: string; onPress: () => void }) {
  const { c } = useTheme();
  const video = media.kind === 'video';
  const uri = useMediaUri(video ? undefined : media);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: 14, overflow: 'hidden', backgroundColor: video ? DARK : c.fill, opacity: pressed ? 0.8 : 1, alignItems: 'center', justifyContent: 'center' })}>
      {video ? (
        <>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(251,248,241,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <PlayShape size={22} color={LIGHT} />
          </View>
          {secsOf(media) ? (
            <View style={{ position: 'absolute', left: 6, bottom: 6 }}>
              <T size={13} lh={17} w={600} color={LIGHT}>{clockText(secsOf(media))}</T>
            </View>
          ) : null}
        </>
      ) : uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} contentFit="cover" accessibilityIgnoresInvertColors />
      ) : null}
    </Pressable>
  );
}

// --- audio ----------------------------------------------------------------------------------

function AudioRow({ media }: { media: MediaRef }) {
  const { c } = useTheme();
  const [st, setSt] = useState({ playing: false, time: 0, duration: secsOf(media) });
  const handle = useRef<PlayerHandle | null>(null);
  const off = useRef<(() => void) | undefined>(undefined);

  const open = async (): Promise<PlayerHandle | null> => {
    if (handle.current && !handle.current.released) return handle.current;
    try {
      const h = await audio().open(uriOf(media), 'playback', media.name ?? 'Audio');
      handle.current = h;
      off.current?.();
      off.current = h.subscribe((e) => {
        if (e.type === 'released') { setSt((s) => ({ ...s, playing: false })); return; }
        if (e.type === 'interrupted') { setSt((s) => ({ ...s, playing: false })); return; }
        const s = e.status;
        setSt({ playing: s.playing && !s.isBuffering, time: s.currentTime, duration: s.duration > 0 ? s.duration : secsOf(media) });
      });
      return h;
    } catch {
      return null;
    }
  };
  useEffect(() => () => { off.current?.(); handle.current?.release(); handle.current = null; }, []);

  const toggle = async () => {
    const h = await open();
    if (!h) return;
    if (st.playing) h.pause();
    else {
      if (st.duration > 0 && st.time >= st.duration - 0.3) h.seekTo(0);
      h.play();
    }
  };
  const seek = async (to: number) => {
    const h = await open();
    if (!h) return;
    h.seekTo(to);
    setSt((s) => ({ ...s, time: to }));
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TILE, padding: 12, borderRadius: 16, backgroundColor: c.fill, alignSelf: 'stretch' }}>
      <Pressable onPress={() => void toggle()} accessibilityRole="button" accessibilityLabel={st.playing ? 'Pause' : 'Play'}
        style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
        {st.playing ? <PauseShape size={22} color={c.onink} /> : <PlayShape size={22} color={c.onink} />}
      </Pressable>
      <View style={{ flex: 1 }}>
        {media.name ? <T size={15} lh={20} w={600}>{media.name}</T> : null}
        <Scrubber time={st.time} duration={st.duration} onSeek={(s) => void seek(s)} />
      </View>
    </View>
  );
}

// --- video ----------------------------------------------------------------------------------

function VideoPane({ media }: { media: MediaRef }) {
  const player = useVideoPlayer({ uri: uriOf(media) }, (p) => { p.timeUpdateEventInterval = 0.25; });
  const [st, setSt] = useState({ playing: false, time: 0, duration: secsOf(media) });
  const lengthRef = useRef(st.duration);
  const read = () => { const d = player.duration; if (d > 0) lengthRef.current = d; return lengthRef.current; };

  useEffect(() => {
    const subs = [
      player.addListener('timeUpdate', (e: { currentTime: number }) => setSt((s) => ({ ...s, time: e.currentTime, duration: read() }))),
      player.addListener('playingChange', (e: { isPlaying: boolean }) => setSt((s) => ({ ...s, playing: e.isPlaying, duration: read() }))),
      player.addListener('playToEnd', () => setSt((s) => ({ ...s, playing: false }))),
    ];
    return () => subs.forEach((x) => x.remove());
  }, [player]); // eslint-disable-line react-hooks/exhaustive-deps

  const jump = (to: number) => {
    const t = Math.max(0, Math.min(read() || to, to));
    player.currentTime = t;
    setSt((s) => ({ ...s, time: t }));
  };
  const toggle = () => {
    if (st.playing) { player.pause(); return; }
    if (st.duration > 0 && st.time >= st.duration - 0.3) player.currentTime = 0;
    player.play();
  };

  return (
    <View style={{ flex: 1, alignSelf: 'stretch' }}>
      <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls={false} accessibilityLabel="Video" />
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <Scrubber time={st.time} duration={st.duration} onSeek={jump} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, paddingTop: 4 }}>
          <RoundBtn label="Back 10 seconds" onPress={() => jump(st.time - 10)}><T size={15} w={600} color={LIGHT}>−10</T></RoundBtn>
          <RoundBtn label={st.playing ? 'Pause' : 'Play'} big onPress={toggle}>
            {st.playing ? <PauseShape size={28} color={DARK} /> : <PlayShape size={28} color={DARK} />}
          </RoundBtn>
          <RoundBtn label="Forward 10 seconds" onPress={() => jump(st.time + 10)}><T size={15} w={600} color={LIGHT}>+10</T></RoundBtn>
        </View>
      </View>
    </View>
  );
}

function RoundBtn({ label, onPress, big, children }: { label: string; onPress: () => void; big?: boolean; children: React.ReactNode }) {
  const size = big ? 64 : 56;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: big ? LIGHT : 'rgba(251,248,241,0.18)', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      {children}
    </Pressable>
  );
}

// --- viewer ---------------------------------------------------------------------------------

function Viewer({ list, start, onClose }: { list: readonly MediaRef[]; start: number; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [i, setI] = useState(Math.max(0, Math.min(list.length - 1, start)));
  const at = useRef({ i, n: list.length });
  at.current = { i, n: list.length };
  const item = list[i];

  const go = (d: number) => setI((v) => Math.max(0, Math.min(list.length - 1, v + d)));
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_e, g) => {
      if (Math.abs(g.dx) < 50) return;
      const d = g.dx < 0 ? 1 : -1;
      setI((v) => Math.max(0, Math.min(at.current.n - 1, v + d)));
    },
  }), []);

  if (!item) return null;
  const many = list.length > 1;
  return (
    <View style={{ flex: 1, backgroundColor: DARK, paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 12) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, minHeight: 56 }}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon d={X} size={26} color={LIGHT} />
        </Pressable>
        {many ? <T size={15} lh={20} w={600} color={LIGHT}>{`${i + 1} of ${list.length}`}</T> : null}
        <View style={{ minWidth: 44 }} />
      </View>
      <View style={{ flex: 1 }} {...(item.kind === 'photo' ? swipe.panHandlers : {})}>
        {item.kind === 'video' ? (
          <VideoPane key={item.id} media={item} />
        ) : (
          <Image key={item.id} source={{ uri: uriOf(item) }} style={{ flex: 1, width }} contentFit="contain" accessibilityLabel={mediaLabel(item, i, list.length)} accessibilityIgnoresInvertColors />
        )}
        {many && item.kind === 'photo' ? (
          <>
            {i > 0 ? <Arrow side="left" label="Previous" onPress={() => go(-1)} /> : null}
            {i < list.length - 1 ? <Arrow side="right" label="Next" onPress={() => go(1)} /> : null}
          </>
        ) : null}
      </View>
      {many && item.kind === 'video' ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 }}>
          <Pressable onPress={() => go(-1)} disabled={i === 0} accessibilityRole="button" accessibilityLabel="Previous" style={{ minHeight: 44, minWidth: 88, justifyContent: 'center', opacity: i === 0 ? 0.3 : 1 }}>
            <T size={16} w={600} color={LIGHT}>Previous</T>
          </Pressable>
          <Pressable onPress={() => go(1)} disabled={i === list.length - 1} accessibilityRole="button" accessibilityLabel="Next" style={{ minHeight: 44, minWidth: 88, justifyContent: 'center', alignItems: 'flex-end', opacity: i === list.length - 1 ? 0.3 : 1 }}>
            <T size={16} w={600} color={LIGHT}>Next</T>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function Arrow({ side, label, onPress }: { side: 'left' | 'right'; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={{ position: 'absolute', top: '50%', marginTop: -24, [side]: 8, width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(23,20,15,0.6)', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ transform: [{ rotate: side === 'left' ? '0deg' : '180deg' }] }}><Icon name="back" size={24} color={LIGHT} /></View>
    </Pressable>
  );
}

// --- public ---------------------------------------------------------------------------------

export type MediaViewProps = {
  media: MediaRef;
  /** The whole set, so the full-screen viewer can move between items. Defaults to just this one. */
  list?: readonly MediaRef[];
  /** Square tile size, at least 72. Default 96. Audio is a full width row and ignores it. */
  size?: number;
};

/**
 * One stored item. A photo or video is a square tile, and a tap opens a full-screen viewer (swipe or the
 * arrows move through `list`). A video plays there with a seek bar and 10 second jumps. Audio is a compact
 * row with play and pause and a seek bar.
 */
export function MediaView({ media, list, size = TILE }: MediaViewProps) {
  const lockCover = useLockCover();
  const [open, setOpen] = useState(false);
  const all = list && list.length > 0 ? list : [media];
  const index = Math.max(0, all.findIndex((m) => m.id === media.id));
  if (media.kind === 'audio') return <AudioRow media={media} />;
  const side = Math.max(MIN_TILE, size);
  return (
    <>
      <Tile media={media} size={side} label={mediaLabel(media, index, all.length)} onPress={() => setOpen(true)} />
      <Modal visible={open && !lockCover} animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        {open ? <Viewer list={all.filter((m) => m.kind !== 'audio')} start={Math.max(0, all.filter((m) => m.kind !== 'audio').findIndex((m) => m.id === media.id))} onClose={() => setOpen(false)} /> : null}
      </Modal>
    </>
  );
}

export type MediaStripProps = {
  items: readonly MediaRef[];
  /** Shows an Add tile at the end. */
  onAdd?: () => void;
  /** Shows a remove button on each tile. */
  onRemove?: (media: MediaRef) => void;
  size?: number;
  addLabel?: string;
};

/** A horizontal row of tiles for a list of refs, with an optional Add tile and a remove button per tile. */
export function MediaStrip({ items, onAdd, onRemove, size = TILE, addLabel = 'Add photo or video' }: MediaStripProps) {
  const lockCover = useLockCover();
  const { c } = useTheme();
  const side = Math.max(MIN_TILE, size);
  const visual = items.filter((m) => m.kind !== 'audio');
  const [view, setView] = useState<number | null>(null);
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 8, paddingRight: 8 }}>
        {visual.map((m, n) => (
          <View key={m.id}>
            <Tile media={m} size={side} label={mediaLabel(m, n, visual.length)} onPress={() => setView(n)} />
            {onRemove ? (
              <Pressable onPress={() => onRemove(m)} accessibilityRole="button" accessibilityLabel={`Remove ${mediaLabel(m, n, visual.length).replace(/^(Photo|Video)/, (w) => w.toLowerCase())}`}
                style={{ position: 'absolute', top: -14, right: -14, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon d={X} size={14} color={c.onink} sw={2.2} />
                </View>
              </Pressable>
            ) : null}
          </View>
        ))}
        {onAdd ? (
          <Pressable onPress={onAdd} accessibilityRole="button" accessibilityLabel={addLabel}
            style={({ pressed }) => ({ width: side, height: side, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.sub, alignItems: 'center', justifyContent: 'center', gap: 2, opacity: pressed ? 0.7 : 1 })}>
            <Icon name="plus" size={24} />
            <T size={14} lh={18} w={600}>Add</T>
          </Pressable>
        ) : null}
      </View>
      <Modal visible={view !== null && !lockCover} animationType="fade" onRequestClose={() => setView(null)} statusBarTranslucent>
        {view !== null ? <Viewer list={visual} start={view} onClose={() => setView(null)} /> : null}
      </Modal>
    </>
  );
}
