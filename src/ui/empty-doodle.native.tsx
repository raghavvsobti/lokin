import { Canvas, Circle, Group } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { EASE_SINE } from './ease';
import { Icon, type IconName } from './icon';

const BOX = 88;

/**
 * The empty state's icon, floating gently over a soft blob with two drifting dots, drawn with Skia.
 * Reduce motion keeps everything still.
 */
export function EmptyDoodle({ icon, size = 40 }: { icon: IconName; size?: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce) {
      t.value = 0;
      return;
    }
    t.value = withRepeat(withSequence(withTiming(1, { duration: 1800, easing: EASE_SINE }), withTiming(0, { duration: 1800, easing: EASE_SINE })), -1, false);
  }, [reduce, t]);
  const float = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * t.value }] }));
  const blob = useDerivedValue(() => 30 + 3 * t.value);
  const dotA = useDerivedValue(() => [{ translateY: -5 * t.value }]);
  const dotB = useDerivedValue(() => [{ translateY: 4 * t.value }]);
  return (
    <View testID="empty-doodle" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: BOX, height: BOX, alignItems: 'center', justifyContent: 'center' }}>
      <Canvas pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: BOX, height: BOX }}>
        <Circle cx={BOX / 2} cy={BOX / 2 + 4} r={blob} color={c.fill} />
        <Group transform={dotA}><Circle cx={BOX - 14} cy={22} r={3.5} color={c.line} /></Group>
        <Group transform={dotB}><Circle cx={14} cy={BOX - 24} r={2.5} color={c.line} /></Group>
      </Canvas>
      <Animated.View style={float}>
        <Icon name={icon} size={size} color="sub" />
      </Animated.View>
    </View>
  );
}
