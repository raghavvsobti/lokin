import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const SPRING = { damping: 14, stiffness: 520, mass: 0.6 } as const;

export type PressProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Scale while held. Default 0.96. */
  to?: number;
  /** Sink in px while held, for keycap buttons. Default 0. */
  sink?: number;
  /** Light haptic on press. Default true. */
  buzz?: boolean;
};

/** Pressable that springs down while held and buzzes on tap. Reduce motion keeps the buzz and skips the spring. */
export function Press({ style, children, to = 0.96, sink = 0, buzz = true, onPress, onPressIn, onPressOut, disabled, ...rest }: PressProps) {
  const reduce = useReducedMotion();
  const k = useSharedValue(0);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: k.value * sink }, { scale: 1 + (to - 1) * k.value }] }));
  return (
    <AnimatedPressable {...rest} disabled={disabled} style={[style, anim]}
      onPressIn={(e) => { if (!reduce) k.value = withSpring(1, SPRING); onPressIn?.(e); }}
      onPressOut={(e) => { k.value = reduce ? 0 : withSpring(0, SPRING); onPressOut?.(e); }}
      onPress={onPress ? (e) => { if (buzz) haptic.tap(); onPress(e); } : undefined}>
      {children}
    </AnimatedPressable>
  );
}
