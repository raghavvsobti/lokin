import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import type { ArtProps } from './beats';
import { SageStill } from './sage';

/**
 * The Awakening cover where there is no Skia canvas (the web): the figure on its lotus under the
 * night sky, still. The phone draws the moving picture in `awaken-art.native`.
 */
export function AwakenArt({ W, H, left, top, size }: ArtProps) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: W, height: H }}>
      <Svg width={W} height={H}>
        <Defs><LinearGradient id="aw-night" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#0a0820" /><Stop offset="0.42" stopColor="#1e1650" /><Stop offset="0.68" stopColor="#47296c" /><Stop offset="1" stopColor="#8a4a6e" /></LinearGradient></Defs>
        <Rect width={W} height={H} fill="url(#aw-night)" />
      </Svg>
      <View style={{ position: 'absolute', left, top }}><SageStill size={size} /></View>
    </View>
  );
}
