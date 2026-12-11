import { useImperativeHandle, type ReactNode, type Ref } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

export type NudgeRef = { shake: () => void };

/** Wraps a block that can shake side to side, the "no, look here" gesture. Reduce motion keeps it still. */
export function Nudge({ ref, children, testID }: { ref?: Ref<NudgeRef>; children: ReactNode; testID?: string }) {
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  useImperativeHandle(ref, () => ({
    shake: () => {
      if (reduce) return;
      x.value = withSequence(withTiming(-10, { duration: 50 }), withTiming(10, { duration: 70 }), withTiming(-7, { duration: 70 }), withTiming(7, { duration: 70 }), withTiming(0, { duration: 60 }));
    },
  }), [reduce, x]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <Animated.View testID={testID} style={a}>{children}</Animated.View>;
}
