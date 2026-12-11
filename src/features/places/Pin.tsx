import { useEffect } from 'react';
import { HERO } from '@/theme';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

/**
 * The pin that stays in the middle of the map while the map moves under it. It lifts while
 * you drag and drops with a bounce when you let go. Its tip marks the spot.
 */
export function CenterPin({ lifted }: { lifted: boolean }) {
  const reduce = useReducedMotion();
  const up = useSharedValue(0);
  useEffect(() => {
    up.value = reduce ? (lifted ? 1 : 0) : withSpring(lifted ? 1 : 0, lifted ? { damping: 14, stiffness: 220 } : { damping: 8, stiffness: 260, mass: 0.7 });
  }, [lifted, reduce, up]);
  const pin = useAnimatedStyle(() => ({ transform: [{ translateY: -14 * up.value }] }));
  const shadow = useAnimatedStyle(() => ({ opacity: 0.35 - 0.2 * up.value, transform: [{ scaleX: 1 - 0.45 * up.value }] }));
  return (
    <View testID="center-pin" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      {/* The box is twice the pin height so the tip sits on the exact centre. */}
      <View style={{ height: 104, alignItems: 'center' }}>
        <Animated.View style={[{ alignItems: 'center' }, pin]}>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#17140f', borderWidth: 3, borderColor: '#fbf8f1', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: HERO.pop }} />
          </View>
          <View style={{ width: 3, height: 18, backgroundColor: '#17140f', borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} />
        </Animated.View>
        <Animated.View style={[{ width: 14, height: 5, borderRadius: 3, backgroundColor: '#17140f', marginTop: -2 }, shadow]} />
      </View>
    </View>
  );
}
