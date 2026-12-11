import { useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { haptic } from '@/lib/haptics';
import { HeroTheme } from '@/theme';

const STILL = typeof process !== 'undefined' && !!process.env?.JEST_WORKER_ID;

/**
 * A card with two faces. Tap and it flips over on a spring. The back face sets the height,
 * so long text never clips. Both faces stay in the tree for screen readers.
 */
export function FlipCard({ front, back, label, bg, style }: { front: ReactNode; back: ReactNode; label: string; bg: string; style?: StyleProp<ViewStyle> }) {
  const [flipped, setFlipped] = useState(false);
  const turn = useRef(new Animated.Value(0)).current;
  const flip = () => {
    const next = !flipped;
    setFlipped(next);
    haptic.tap();
    if (STILL) turn.setValue(next ? 1 : 0);
    else Animated.spring(turn, { toValue: next ? 1 : 0, damping: 11, stiffness: 90, mass: 0.9, useNativeDriver: true }).start();
  };
  const deg = (a: string, b: string) => turn.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const face: ViewStyle = { backgroundColor: bg, borderRadius: 28, padding: 22, backfaceVisibility: 'hidden' };
  return (
    <Pressable onPress={flip} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={flipped ? 'Flips back to the word' : 'Flips to the meaning'} accessibilityState={{ expanded: flipped }}>
      <View style={[{ minHeight: 340 }, style]}>
        <Animated.View style={[face, { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, transform: [{ perspective: 900 }, { rotateY: deg('0deg', '180deg') }] }]}><HeroTheme>{front}</HeroTheme></Animated.View>
        <Animated.View style={[face, { flex: 1, minHeight: 340, transform: [{ perspective: 900 }, { rotateY: deg('180deg', '360deg') }] }]}><HeroTheme>{back}</HeroTheme></Animated.View>
      </View>
    </Pressable>
  );
}
