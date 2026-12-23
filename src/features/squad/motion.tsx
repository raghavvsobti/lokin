import { useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

/**
 * Squad motion. Both are style animations the phone runs on its own: no shared value and no per-frame
 * code for each face, so a wall of a hundred costs nothing while it scrolls.
 */

const UP = { from: { opacity: 0, transform: [{ translateY: 14 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } };

/** Fades and floats up once. `index` staggers a list, capped so row 40 does not wait two seconds. */
export function Rise({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  return (
    <Animated.View style={[style, reduce ? null : { animationName: UP, animationDuration: '380ms', animationDelay: `${Math.min(index, 8) * 45}ms`, animationTimingFunction: 'ease-out', animationFillMode: 'backwards' }]}>
      {children}
    </Animated.View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const PRESS = { transitionProperty: 'transform', transitionDuration: '130ms', transitionTimingFunction: 'ease-out' } as const;

/** A Pressable that squishes a little under the thumb. Takes the same props and style as Pressable. */
export function Springy({ children, style, ...rest }: Omit<PressableProps, 'style' | 'children'> & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const [down, setDown] = useState(false);
  return (
    <AnimatedPressable {...rest} style={[style, PRESS, { transform: [{ scale: down ? 0.96 : 1 }] }]}
      onPressIn={(e) => { setDown(true); rest.onPressIn?.(e); }}
      onPressOut={(e) => { setDown(false); rest.onPressOut?.(e); }}>
      {children}
    </AnimatedPressable>
  );
}
