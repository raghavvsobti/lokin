import { View } from 'react-native';

import { arcPoint, type SkyBody } from './sky';

export type SkyArcProps = SkyBody & { width: number; height: number; /** Ink for the dotted path. */ line: string; /** The hero color behind, used to cut the moon into a crescent. */ bg: string; /** Skip the glide in. */ still?: boolean };

export const DOTS = 13;
export const BODY = 26;

/** Web and tests: the same arc in plain views, no glide. Native draws it with Skia (SkyArc.native.tsx). */
export function SkyArc({ body, t, width, height, line, bg }: SkyArcProps) {
  const at = arcPoint(t, width - BODY, height - BODY);
  return (
    <View testID="sky-arc" accessible accessibilityRole="image" accessibilityLabel={body === 'sun' ? 'Sun on its way across the sky' : 'Moon on its way across the sky'}
      style={{ width, height }}>
      {Array.from({ length: DOTS }, (_, i) => {
        const p = arcPoint(i / (DOTS - 1), width - BODY, height - BODY);
        return <View key={i} style={{ position: 'absolute', left: p.x + BODY / 2 - 2, top: p.y + BODY / 2 - 2, width: 4, height: 4, borderRadius: 2, backgroundColor: line, opacity: 0.35 }} />;
      })}
      <View style={{ position: 'absolute', left: at.x, top: at.y, width: BODY, height: BODY, borderRadius: BODY / 2, backgroundColor: body === 'sun' ? '#fffaf0' : '#17140f', borderWidth: 2, borderColor: '#17140f', overflow: 'hidden' }}>
        {body === 'moon' ? <View style={{ position: 'absolute', left: 8, top: -4, width: BODY - 4, height: BODY - 4, borderRadius: BODY / 2, backgroundColor: bg }} /> : null}
      </View>
    </View>
  );
}
