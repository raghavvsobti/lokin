import { Component, useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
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
  /** Stretches or shortens the awakening: 1 is its normal length. */
  pace?: number;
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
const SKIP_MS = 120;
/** The phone's own unlock sheet is still sliding away: wait for it, or it hides the first beat. */
const HUSH_MS = 120;
/** How long "Still locked" stays after a try that did not open it. */
const MISS_MS = 3200;
/** What a screen reader hears for the picture. */
export const FIGURE_LABEL = 'The Buddha seated on a lotus, one hand touching the earth';

/**
 * The App lock cover, the first one grown up: the Buddha on a lotus throne under the bodhi tree at
 * night, his right hand on the earth, a thin moon, mist on the hills, a halo turning slowly behind
 * the head, the whole scene breathing. The eyes never open and the figure never moves. Unlocking
 * plays the awakening in two seconds (one or three, if the person picks Fast or Slow), in the order the old account gives it: a spark where his
 * fingers touch the earth, the earth trembles and light rolls out over the ground, the light rises
 * in him from the heart as gold, the dot between the brows flares, the flame stands on the crown,
 * the halo draws itself ring after ring, the five colours of his light roll out, the tree catches
 * light leaf by leaf and lets its leaves go, the night turns to dawn, and the light grows into the
 * app. A tap anywhere skips it. Fixed colours, the same in every theme.
 *
 * For the hand that holds the phone: the picture itself is a button (touch him to unlock), a try
 * that did not open says so and the button shakes its head once, and the two beats of the story
 * that matter (the touch, the flame) can be felt.
 */
export function AwakeningLock({ name, bio, asking, onBio, onPin, extra, opening = false, onOpened, pace = 1, art: Art = AwakenArt }: Props) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const reduce = useReducedMotion();
  const breath = useSharedValue(0);
  const clock = useSharedValue(0);
  const wake = useSharedValue(0);
  const fade = useSharedValue(1);
  const ring = useSharedValue(0);
  const nudge = useSharedValue(0);
  const ended = useRef(false);
  const beats = useRef<ReturnType<typeof setTimeout>[]>([]);
  // A try that came back without opening: say so for a moment, and shake the button once.
  const [missed, setMissed] = useState(false);
  const wasAsking = useRef(asking);
  const missT = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (missT.current) clearTimeout(missT.current); }, []);
  useEffect(() => {
    const before = wasAsking.current;
    wasAsking.current = asking;
    if (!before || asking || opening) return;
    setMissed(true);
    if (!reduce) nudge.value = withSequence(withTiming(-7, { duration: 60 }), withTiming(7, { duration: 90 }), withTiming(-5, { duration: 80 }), withTiming(4, { duration: 70 }), withTiming(0, { duration: 60 }));
    if (missT.current) clearTimeout(missT.current);
    missT.current = setTimeout(() => setMissed(false), MISS_MS);
  }, [asking, opening, reduce, nudge]);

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
    setMissed(false);
    // The first beat the fingers can feel: his hand on the earth.
    haptic.tap();
    // With motion turned down there is no story: the cover lets go in one soft fade.
    if (reduce) { fade.value = withTiming(0, { duration: FADE_MS }, (fin) => { if (fin) runOnJS(finish)(); }); return; }
    const story = STORY_MS * pace;
    wake.value = withDelay(HUSH_MS, withTiming(1, { duration: story, easing: Easing.linear }));
    fade.value = withDelay(HUSH_MS + story, withTiming(0, { duration: FADE_MS * pace, easing: Easing.out(Easing.quad) }, (fin) => { if (fin) runOnJS(finish)(); }));
    // The second: the flame standing up on the crown.
    beats.current = [setTimeout(() => haptic.success(), HUSH_MS + story * BEAT.flame[0])];
    return () => beats.current.forEach(clearTimeout);
  }, [opening, reduce, pace, wake, fade, finish]);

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
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: nudge.value }] }));
  /** What touching the picture does: the same as the main button under it. */
  const primary = bio ? onBio : onPin;
  const hint = asking ? (Platform.OS === 'ios' ? 'Look at your iPhone' : 'Touch the sensor') : missed ? 'Still locked. Tap to try again.' : `Tap to use ${Platform.OS === 'ios' ? 'Face ID' : 'your fingerprint'}`;

  const hello = name ? `${greet(Math.floor(min / 60))}, ${name}.` : 'Welcome back.';
  const line = LINES[Number(day.slice(8, 10)) % LINES.length]!;

  return (
    <Animated.View testID={opening ? 'lock-opening' : 'lock-screen'} style={[FILL, { backgroundColor: '#0d0b24', overflow: 'hidden' }, root]}>
      <ArtGuard still={<View pointerEvents="none" style={{ position: 'absolute', left, top }}><SageStill size={size} /></View>}>
        <Art W={W} H={H} left={left} top={top} size={size} breath={breath} clock={clock} wake={wake} />
      </ArtGuard>
      {/* The picture is a button too: touch him and the phone asks for your finger. */}
      <Pressable testID="lock-figure" onPress={primary} disabled={asking || opening} accessible accessibilityRole="image" accessibilityLabel={FIGURE_LABEL} accessibilityHint={opening ? undefined : 'Double tap to unlock'}
        style={{ position: 'absolute', left, top, width: size, height: tall }} />
      {opening ? <T accessibilityLiveRegion="assertive" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}>Unlocked</T> : null}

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
              <Animated.View style={[{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }, shake]}>
                {/* The ring calls for a touch. It rests while the phone is already asking. */}
                {asking ? null : <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 96, height: 96, borderRadius: 48, borderWidth: 2.5, borderColor: GOLD }, ringA]} />}
                <Pressable onPress={onBio} disabled={asking || opening} accessibilityRole="button" accessibilityLabel={`Unlock with ${bioName()}`} accessibilityState={{ busy: asking }}
                  style={({ pressed }) => ({ width: 82, height: 82, borderRadius: 41, backgroundColor: 'rgba(255,207,107,0.16)', borderWidth: 2, borderColor: GOLD, alignItems: 'center', justifyContent: 'center', opacity: asking ? 0.55 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
                  <Icon name="finger" size={38} color={GOLD} />
                </Pressable>
              </Animated.View>
              <T size={15} lh={20} w={600} color={missed && !asking ? GOLD : SOFT} center accessibilityLiveRegion="polite">{hint}</T>
              <Pressable onPress={onPin} disabled={opening} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}>
                <T size={15} lh={20} w={600} color={CREAM} style={{ textDecorationLine: 'underline' }}>Use phone PIN instead</T>
              </Pressable>
            </>
          ) : (
            <>
              <Animated.View style={[{ alignSelf: 'stretch' }, shake]}>
                <Pressable onPress={onPin} disabled={asking || opening} accessibilityRole="button" accessibilityLabel="Unlock" accessibilityState={{ busy: asking }}
                  style={({ pressed }) => ({ minHeight: 56, borderRadius: 28, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center', opacity: asking ? 0.55 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                  <T size={17} w={700} color={INK}>Unlock with phone PIN</T>
                </Pressable>
              </Animated.View>
              {missed && !asking ? <T size={15} lh={20} w={600} color={GOLD} center accessibilityLiveRegion="polite">Still locked. Tap to try again.</T> : null}
            </>
          )}
          {opening ? null : extra}
        </Animated.View>
      </View>

      {/* While the story plays, one tap anywhere lets it go. */}
      {opening ? <Pressable testID="lock-skip" onPress={skip} accessibilityRole="button" accessibilityLabel="Skip" style={FILL} /> : null}
    </Animated.View>
  );
}
