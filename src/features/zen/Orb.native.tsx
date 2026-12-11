import { BlurMask, Canvas, Circle, Group, vec } from '@shopify/react-native-skia';
import { useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { breath } from '@/features/zen/logic';
import { HERO } from '@/theme';

const SIZE = 300;
const MID = SIZE / 2;

/** The breathing orb: a soft halo, a body and a bright core, swelling for 4 seconds and settling for 4. Still with reduce motion. */
export function Orb({ scale }: { scale: number }) {
  const reduce = useReducedMotion();
  const s = useSharedValue(reduce ? 1 : scale);
  useFrameCallback((f) => { 'worklet'; if (!reduce) s.value = breath(f.timeSinceFirstFrame).scale; });
  const grow = useDerivedValue(() => [{ scale: s.value }]);
  return (
    <Canvas pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: SIZE, height: SIZE }}>
      <Group transform={grow} origin={vec(MID, MID)}>
        <Circle cx={MID} cy={MID} r={146} color={HERO.sky} opacity={0.4}><BlurMask blur={22} style="normal" /></Circle>
        <Circle cx={MID} cy={MID} r={110} color={HERO.sky} />
        <Circle cx={MID - 18} cy={MID - 24} r={64} color={HERO.mint} opacity={0.55}><BlurMask blur={26} style="normal" /></Circle>
        <Circle cx={MID - 30} cy={MID - 40} r={22} color="#ffffff" opacity={0.5}><BlurMask blur={12} style="normal" /></Circle>
      </Group>
    </Canvas>
  );
}
