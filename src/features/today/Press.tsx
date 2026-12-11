import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

const APressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> };

/** A pressable that sinks a little on touch and springs back. */
export function Press({ style, onPressIn, onPressOut, ...rest }: Props) {
  const reduce = useReducedMotion();
  const s = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <APressable {...rest} style={[style, anim]}
      onPressIn={(e) => { if (!reduce) s.value = withSpring(0.97, { damping: 15, stiffness: 400 }); onPressIn?.(e); }}
      onPressOut={(e) => { if (!reduce) s.value = withSpring(1, { damping: 12, stiffness: 260 }); onPressOut?.(e); }} />
  );
}
