import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import type { Stage } from './scenes';
import { tree } from './shapes';

/**
 * The bodhi tree over the statue: a dark trunk and canopy while he sits, and the same shapes in
 * gold that come up as he wakes (`wake` from `from` to `to`). Two pictures in all, cut to the tree's
 * own height, so they stay light on the phone.
 */
export function Tree({ W, cx, headY, groundY, size, wake, from, to, tint }: Stage & { wake: SharedValue<number>; from: number; to: number; tint: string }) {
  const t = tree(W, cx, headY, groundY, size);
  const h = groundY + 4;
  const dark = useAnimatedStyle(() => ({ opacity: 1 - 0.75 * Math.max(0, Math.min(1, (wake.value - from) / (to - from))) }));
  const lit = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (wake.value - from) / (to - from))) }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: h }}>
      <Animated.View style={dark}>
        <Svg width={W} height={h}><Path d={t.trunk} fill={tint} /><Path d={t.leaves} fill={tint} /></Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, opacity: 0 }, lit]}>
        <Svg width={W} height={h}>
          <Defs><LinearGradient id="tree-lit" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#fff3b8" /><Stop offset="1" stopColor="#f0a830" /></LinearGradient></Defs>
          <Path d={t.trunk} fill="#8a5a1c" fillOpacity={0.3} />
          <Path d={t.leaves} fill="url(#tree-lit)" stroke="#fffbe0" strokeWidth={0.8} strokeOpacity={0.8} />
        </Svg>
      </Animated.View>
    </View>
  );
}
