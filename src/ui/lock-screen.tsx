import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { BrandMark } from './brand';
import { Icon } from './icon';
import { T } from './text';
import { bio as bioName } from '@/lib/bio';

const INK = '#17140f';
const CREAM = '#fbf8f1';

export type LockScreenProps = {
  /** First name, or empty before one is set. */
  name: string;
  /** The phone has a fingerprint or face set up. */
  bio: boolean;
  /** A system unlock sheet is open right now. */
  asking: boolean;
  onBio: () => void;
  onPin: () => void;
  /** Shown under the buttons (the emergency card). */
  extra?: ReactNode;
};

const greet = (h: number) => (h < 5 ? 'Up late' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 22 ? 'Evening' : 'Up late');

/**
 * The App lock cover. Tomato sunrise like the app icon, the mark floating, and the fingerprint
 * button front and centre with a ring that breathes. Fixed colours, so it looks the same in every
 * theme and in dark mode.
 */
export function LockScreen({ name, bio, asking, onBio, onPin, extra }: LockScreenProps) {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const bob = useSharedValue(0);
  const ring = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    bob.value = withRepeat(withSequence(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.sin) })), -1);
    ring.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false);
  }, [reduce, bob, ring]);
  const floatA = useAnimatedStyle(() => ({ transform: [{ translateY: -8 * bob.value }, { rotate: `${-2 + 4 * bob.value}deg` }] }));
  const ringA = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - ring.value), transform: [{ scale: 1 + 0.45 * ring.value }] }));
  const hello = name ? `${greet(new Date().getHours())}, ${name}.` : 'Welcome back.';

  return (
    <View testID="lock-screen" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
      <Svg style={{ position: 'absolute', top: 0, left: 0 }} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="lk" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#ff8054" /><Stop offset="1" stopColor="#e5401c" /></LinearGradient>
          <RadialGradient id="sun" cx="50" cy="34" r="46" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#ffd447" stopOpacity="0.85" /><Stop offset="0.55" stopColor="#ffd447" stopOpacity="0.3" /><Stop offset="1" stopColor="#ffd447" stopOpacity="0" /></RadialGradient>
        </Defs>
        <Rect width="100" height="100" fill="url(#lk)" />
        <Rect width="100" height="100" fill="url(#sun)" />
      </Svg>

      <View style={{ flex: 1, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, paddingHorizontal: 28, alignItems: 'center' }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
          <Animated.View style={floatA}><BrandMark size={168} /></Animated.View>
          <T size={44} lh={48} w={800} title em={-0.03} color={INK} accessibilityRole="header">lokin</T>
          <T size={18} lh={24} w={600} color={INK} center>{hello}</T>
          <T size={15} lh={20} color="#3a1a10" center>Locked in. Your stuff stays yours.</T>
        </View>

        <View style={{ alignItems: 'center', gap: 14, alignSelf: 'stretch' }}>
          {bio ? (
            <>
              <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
                <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 96, height: 96, borderRadius: 48, borderWidth: 3, borderColor: CREAM }, ringA]} />
                <Pressable onPress={onBio} disabled={asking} accessibilityRole="button" accessibilityLabel={`Unlock with ${bioName()}`}
                  style={({ pressed }) => ({ width: 84, height: 84, borderRadius: 42, backgroundColor: INK, borderWidth: 3, borderColor: CREAM, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
                  <Icon name="finger" size={40} color={CREAM} />
                </Pressable>
              </View>
              <T size={15} lh={20} w={600} color={INK} accessibilityLiveRegion="polite">{asking ? (Platform.OS === 'ios' ? 'Look at your iPhone' : 'Touch the sensor') : `Tap to use ${Platform.OS === 'ios' ? 'Face ID' : 'your fingerprint'}`}</T>
              <Pressable onPress={onPin} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}>
                <T size={15} lh={20} w={600} color={INK} style={{ textDecorationLine: 'underline' }}>Use phone PIN instead</T>
              </Pressable>
            </>
          ) : (
            <Pressable onPress={onPin} disabled={asking} accessibilityRole="button" accessibilityLabel="Unlock"
              style={({ pressed }) => ({ minHeight: 56, alignSelf: 'stretch', borderRadius: 28, backgroundColor: INK, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <T size={17} w={700} color={CREAM}>Unlock with phone PIN</T>
            </Pressable>
          )}
          {extra}
        </View>
      </View>
    </View>
  );
}
