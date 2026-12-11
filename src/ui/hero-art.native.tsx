import { Canvas, Fill, LinearGradient, Rect, Turbulence, vec } from '@shopify/react-native-skia';
import { StyleSheet } from 'react-native';

import { shade } from './color';

/** Warm gradient (a lighter top left, a deeper bottom right of the same hue) with film grain on top. Static: draws once per size. */
export function HeroArt({ bg, w, h }: { bg: string; w: number; h: number }) {
  if (!w || !h) return null;
  return (
    <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Rect x={0} y={0} width={w} height={h}>
        <LinearGradient start={vec(0, 0)} end={vec(w, h)} colors={[shade(bg, 0.14), bg, shade(bg, -0.08)]} />
      </Rect>
      <Fill opacity={0.09}><Turbulence freqX={0.85} freqY={0.85} octaves={2} seed={3} /></Fill>
    </Canvas>
  );
}
