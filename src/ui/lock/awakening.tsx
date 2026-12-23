import { Component, useCallback, useEffect, useRef, type ComponentType, type ReactNode } from 'react';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../icon';
import { T } from '../text';
import { AwakenArt } from './awaken-art';
import { SageStill } from './sage';
import { BEAT, FADE_MS, STORY_MS, type ArtProps } from './beats';
import { SAGE } from './shapes';
import { bio as bioName } from '@/lib/bio';
import { formatDay, formatTime } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { dayKey, minOf, useNow } from '@/lib/time';

const CREAM = '#fbf8f1';
const SOFT = 'rgba(251,248,241,0.74)';
const GOLD = '#ffcf6b';
const INK = '#17140f';
const FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
const SHADE = { textShadowColor: 'rgba(10,6,30,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 } as const;

type Props = {
  name: string;
  bio: boolean;
  asking: boolean;
  onBio: () => void;
  onPin: () => void;
  extra?: ReactNode;
  opening?: boolean;
  onOpened?: () => void;
  /** The picture. The phone's is a Skia canvas, the web's a still. */
  art?: ComponentType<ArtProps>;
};

const LINES = [
  'Breathe in. Breathe out. Then begin.',
  'Stillness first. Everything else after.',
  'This moment is enough.',
  'Let the mind settle like water.',
  'Nothing to chase. Nowhere to be.',
  'Sit. Breathe. Arrive.',
  'Peace is already here.',
];
const greet = (h: number) => (h < 5 ? 'Up late' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 22 ? 'Evening' : 'Up late');

/** If the moving picture cannot be drawn, the still figure shows in its place. The lock itself must never fail to open. */
class ArtGuard extends Component<{ still: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() { return this.state.failed ? this.props.still : this.props.children; }
}

export const AWAKEN_MS = STORY_MS + FADE_MS;
const SKIP_MS = 180;
const HUSH_MS = 160;

/**
 * The App lock cover, the first one grown up: a figure in meditation on a lotus under the bodhi
 * tree at night, a thin moon, mist on the hills, a mandala turning slowly behind the head, the
 * whole scene breathing. The eyes never open and the figure never moves. Unlocking plays the
 * awakening in under three seconds: the morning star comes out, a light starts at the heart and
 * spreads through the body as gold, the mandala draws itself ring after ring, light rolls out over
 * the ground, the lotus opens, the tree catches light leaf by leaf, petals fall, the night turns to
 * dawn, and the light grows into the app. A tap anywhere skips it. Fixed colours, the same in every theme.
 */
export function AwakeningLock({ name, bio, asking, onBio, onPin, extra, opening = false, onOpened, art: Art = AwakenArt }: Props) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const reduce = useReducedMotion();
  const breath = useSharedValue(0);
  const clock = useSharedValue(0);
  const wake = useSharedValue(0);
  const fade = useSharedValue(1);
  const ring = useSharedValue(0);
  const ended = useRef(false);
  const beats = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (reduce) return;
    // About five breaths a minute: in for 5.5 s, out for 5.5 s. One linear clock drives the rest.
    breath.value = withRepeat(withTiming(1, { duration: 11000, easing: Easing.linear }), -1);
    clock.value = withRepeat(withTiming(1, { duration: 120000, easing: Easing.linear }), -1);
    ring.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1, false);
  }, [reduce, breath, clock, ring]);

  const finish = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    beats.current.forEach(clearTimeout);
    onOpened?.();
  }, [onOpened]);

  useEffect(() => {
    if (!opening) return;
    ended.current = false;
    haptic.tap();
    if (reduce) { finish(); return; }
    // A short hush first: the phone's own unlock sheet is still sliding away, and frames drop while it does.
    wake.value = withDelay(HUSH_MS, withTiming(1, { duration: STORY_MS, easing: Easing.linear }));
    fade.value = withDelay(HUSH_MS + STORY_MS, withTiming(0, { duration: FADE_MS, easing: Easing.out(Easing.quad) }, (fin) => { if (fin) runOnJS(finish)(); }));
    // The hand meets the ground, then the light arrives: two beats the fingers can feel.
    beats.current = [setTimeout(() => haptic.success(), HUSH_MS + STORY_MS * BEAT.wave[0]), setTimeout(() => haptic.tap(), HUSH_MS + STORY_MS * BEAT.swell[0])];
    return () => beats.current.forEach(clearTimeout);
  }, [opening, reduce, wake, fade, finish]);

  /** A tap during the story: the light lets go at once. */
  const skip = () => {
    if (!opening || ended.current) return;
    cancelAnimation(fade);
    fade.value = withTiming(0, { duration: SKIP_MS }, (fin) => { if (fin) runOnJS(finish)(); });
  };

  const at = useNow();
  const min = minOf(at);
  const day = dayKey(at);

  // The figure sits between the clock and the buttons, as large as that space allows.
  const ratio = SAGE.h / SAGE.w;
  const areaTop = insets.top + 132;
  const areaBot = H - insets.bottom - (bio ? 318 : 236);
  const size = Math.max(150, Math.min(W * 0.76, 340, (areaBot - areaTop) / ratio));
  const tall = size * ratio;
  const left = (W - size) / 2;
  const top = areaTop + Math.max(0, (areaBot - areaTop - tall) / 2);

  const root = useAnimatedStyle(() => ({ opacity: fade.value }));
  const ui = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, wake.value * 14) }));
  const inhale = useAnimatedStyle(() => ({ opacity: (1 - Math.min(1, wake.value * 14)) * Math.max(0, Math.sin(breath.value * Math.PI * 2)) }));
  const exhale = useAnimatedStyle(() => ({ opacity: (1 - Math.min(1, wake.value * 14)) * Math.max(0, -Math.sin(breath.value * Math.PI * 2)) }));
  const ringA = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - ring.value), transform: [{ scale: 1 + 0.45 * ring.value }] }));

  const hello = name ? `${greet(Math.floor(min / 60))}, ${name}.` : 'Welcome back.';
  const line = LINES[Number(day.slice(8, 10)) % LINES.length]!;

  return (
    <Animated.View testID={opening ? 'lock-opening' : 'lock-screen'} style={[FILL, { backgroundColor: '#0d0b24', overflow: 'hidden' }, root]}>
      <ArtGuard still={<View pointerEvents="none" style={{ position: 'absolute', left, top }}><SageStill size={size} /></View>}>
        <Art W={W} H={H} left={left} top={top} size={size} breath={breath} clock={clock} wake={wake} />
      </ArtGuard>
      <View style={{ position: 'absolute', left, top, width: size, height: tall }} accessible accessibilityRole="image" accessibilityLabel="A figure meditating on a lotus" />

      <View style={{ flex: 1, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20, paddingHorizontal: 28, alignItems: 'center' }}>
        <Animated.View style={[{ alignItems: 'center' }, ui]} accessible accessibilityLabel={`${formatTime(min)}, ${formatDay(day, 'long')}`}>
          <T size={15} lh={20} w={600} color={SOFT} style={SHADE}>{formatDay(day, 'long')}</T>
          <T size={60} lh={64} w={800} title em={-0.03} color={CREAM} style={SHADE}>{formatTime(min).replace(/ (am|pm)$/, '')}</T>
        </Animated.View>
        <View style={{ flex: 1 }} />
        <Animated.View style={[{ alignItems: 'center', gap: 4, marginBottom: 10 }, ui]}>
          <T size={20} lh={26} w={700} color={CREAM} center style={SHADE}>{hello}</T>
          <T size={15} lh={21} color={SOFT} center style={SHADE}>{line}</T>
          {reduce ? null : (
            <View style={{ height: 22, alignSelf: 'stretch', marginTop: 4 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <Animated.View style={[{ position: 'absolute', left: 0, right: 0, alignItems: 'center' }, inhale]}><T size={15} lh={22} w={700} color={GOLD}>Breathe in</T></Animated.View>
              <Animated.View style={[{ position: 'absolute', left: 0, right: 0, alignItems: 'center' }, exhale]}><T size={15} lh={22} w={700} color={GOLD}>Breathe out</T></Animated.View>
            </View>
          )}
        </Animated.View>

        {/* Once unlocked the controls leave at once: nothing to press while the light plays. */}
        <Animated.View style={[{ alignItems: 'center', gap: 12, alignSelf: 'stretch', minHeight: 150 }, ui]}>
          {opening ? null : bio ? (
            <>
              <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
                <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 96, height: 96, borderRadius: 48, borderWidth: 2.5, borderColor: GOLD }, ringA]} />
                <Pressable onPress={onBio} disabled={asking || opening} accessibilityRole="button" accessibilityLabel={`Unlock with ${bioName()}`}
                  style={({ pressed }) => ({ width: 82, height: 82, borderRadius: 41, backgroundColor: 'rgba(255,207,107,0.16)', borderWidth: 2, borderColor: GOLD, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
                  <Icon name="finger" size={38} color={GOLD} />
                </Pressable>
              </View>
              <T size={15} lh={20} w={600} color={SOFT} accessibilityLiveRegion="polite">{asking ? (Platform.OS === 'ios' ? 'Look at your iPhone' : 'Touch the sensor') : `Tap to use ${Platform.OS === 'ios' ? 'Face ID' : 'your fingerprint'}`}</T>
              <Pressable onPress={onPin} disabled={opening} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}>
                <T size={15} lh={20} w={600} color={CREAM} style={{ textDecorationLine: 'underline' }}>Use phone PIN instead</T>
              </Pressable>
            </>
          ) : (
            <Pressable onPress={onPin} disabled={asking || opening} accessibilityRole="button" accessibilityLabel="Unlock"
              style={({ pressed }) => ({ minHeight: 56, alignSelf: 'stretch', borderRadius: 28, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <T size={17} w={700} color={INK}>Unlock with phone PIN</T>
            </Pressable>
          )}
          {opening ? null : extra}
        </Animated.View>
      </View>

      {/* While the story plays, one tap anywhere lets it go. */}
      {opening ? <Pressable testID="lock-skip" onPress={skip} accessibilityRole="button" accessibilityLabel="Skip" style={FILL} /> : null}
    </Animated.View>
  );
}
