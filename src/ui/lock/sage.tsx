import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { BODY, BOLD, FINE, GAPS, LAP, LOTUS, OUTLINE, SAGE } from './shapes';

/**
 * The figure on its lotus as one still picture: the lit outline, the fine line work, the closed
 * eyes. Used where there is no Skia canvas to draw the moving one.
 */
export function SageStill({ size }: { size: number }) {
  const line = { stroke: '#ffcf6b', fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={(size * SAGE.h) / SAGE.w} viewBox={`0 0 ${SAGE.w} ${SAGE.h}`}>
      <Defs>
        <LinearGradient id="sage-body" x1="0" y1="14" x2="0" y2="396" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#2a1f5c" /><Stop offset="0.5" stopColor="#191241" /><Stop offset="1" stopColor="#0d0926" /></LinearGradient>
        <LinearGradient id="sage-back" x1="0" y1={LOTUS.back.base} x2="0" y2={LOTUS.back.tip} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#8f2a55" /><Stop offset="1" stopColor="#e87fa2" /></LinearGradient>
        <LinearGradient id="sage-mid" x1="0" y1={LOTUS.mid.base} x2="0" y2={LOTUS.mid.tip} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#c44b78" /><Stop offset="1" stopColor="#ffb3c8" /></LinearGradient>
        <LinearGradient id="sage-front" x1="0" y1={LOTUS.front.base} x2="0" y2={LOTUS.front.tip} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#ee7fa0" /><Stop offset="0.7" stopColor="#ffd9e4" /><Stop offset="1" stopColor="#fff4f7" /></LinearGradient>
      </Defs>
      <Path d={LOTUS.back.d} fill="url(#sage-back)" stroke="#ffd0dc" strokeOpacity={0.55} strokeWidth={1} />
      <Path d={BODY} fill="url(#sage-body)" />
      <Path d={`${OUTLINE} ${GAPS}`} {...line} strokeWidth={2} strokeOpacity={0.85} />
      <Path d={FINE} {...line} strokeWidth={1.2} strokeOpacity={0.5} />
      <Path d={`${BOLD} ${LAP}`} {...line} strokeWidth={1.7} strokeOpacity={0.8} />
      <Circle cx={200} cy={96} r={2.6} fill="#ffe9a8" />
      <Path d={LOTUS.mid.d} fill="url(#sage-mid)" stroke="#ffe3ec" strokeOpacity={0.7} strokeWidth={1} />
      <Path d={LOTUS.front.d} fill="url(#sage-front)" stroke="#ffffff" strokeOpacity={0.8} strokeWidth={1} />
    </Svg>
  );
}
