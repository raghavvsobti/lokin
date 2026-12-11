import { BlurMask, Canvas, Circle, Group } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { useDerivedValue, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { arcPoint } from './sky';
import { BODY, DOTS, type SkyArcProps } from './SkyArc';

export type { SkyArcProps };

/** The sun or moon on its dotted arc, drawn with Skia. It glides in from a little behind where it sits. */
export function SkyArc({ body, t, width, height, line, bg, still }: SkyArcProps) {
  const reduce = useReducedMotion();
  const pos = useSharedValue(reduce || still ? t : Math.max(0, t - 0.18));
  useEffect(() => {
    pos.value = reduce || still ? t : withSpring(t, { damping: 16, stiffness: 60 });
  }, [t, reduce, still, pos]);

  const w = width - BODY;
  const h = height - BODY;
  const cx = useDerivedValue(() => arcPoint(pos.value, w, h).x + BODY / 2);
  const cy = useDerivedValue(() => arcPoint(pos.value, w, h).y + BODY / 2);
  const cutX = useDerivedValue(() => cx.value + 7);
  const cutY = useDerivedValue(() => cy.value - 4);
  const r = BODY / 2;
  const sun = body === 'sun';

  return (
    <Canvas testID="sky-arc" accessible accessibilityRole="image" accessibilityLabel={sun ? 'Sun on its way across the sky' : 'Moon on its way across the sky'} style={{ width, height }}>
      {Array.from({ length: DOTS }, (_, i) => {
        const p = arcPoint(i / (DOTS - 1), w, h);
        return <Circle key={i} cx={p.x + BODY / 2} cy={p.y + BODY / 2} r={2} color={line} opacity={0.35} />;
      })}
      <Group>
        {sun ? <Circle cx={cx} cy={cy} r={r + 4} color="#fffaf0" opacity={0.7}><BlurMask blur={8} style="normal" /></Circle> : null}
        <Circle cx={cx} cy={cy} r={r} color={sun ? '#fffaf0' : '#17140f'} />
        <Circle cx={cx} cy={cy} r={r} color="#17140f" style="stroke" strokeWidth={2} />
        {sun ? null : <Circle cx={cutX} cy={cutY} r={r - 2} color={bg} />}
      </Group>
    </Canvas>
  );
}
