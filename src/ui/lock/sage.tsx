import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { BODY, BOLD, FINE, GAPS, LOTUS, OUTLINE, SAGE, TINY, URNA } from './shapes';

/**
 * The figure on its lotus as one still picture: the lit outline, the fine line work, the closed
 * eyes. Used where there is no Skia canvas to draw the moving one.
 */
export function SageStill({ size }: { size: number }) {
  const line = { stroke: '#ffcf6b', fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={(size * SAGE.h) / SAGE.w} viewBox={`0 0 ${SAGE.w} ${SAGE.h}`}>
      <Defs>
        <LinearGradient id="sage-body" x1="0" y1="36" x2="0" y2="396" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#2a1f5c" /><Stop offset="0.5" stopColor="#191241" /><Stop offset="1" stopColor="#0d0926" /></LinearGradient>
        <LinearGradient id="sage-back" x1="0" y1={LOTUS.back.base} x2="0" y2={LOTUS.back.tip} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#8f2a55" /><Stop offset="1" stopColor="#e87fa2" /></LinearGradient>
        <LinearGradient id="sage-up2" x1="0" y1={LOTUS.up2.base} x2="0" y2={LOTUS.up2.tip} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#a8386a" /><Stop offset="1" stopColor="#f29ab6" /></LinearGradient>
        <LinearGradient id="sage-up" x1="0" y1={LOTUS.up.base} x2="0" y2={LOTUS.up.tip} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#ee7fa0" /><Stop offset="0.7" stopColor="#ffd9e4" /><Stop offset="1" stopColor="#fff4f7" /></LinearGradient>
        <LinearGradient id="sage-down" x1="0" y1={LOTUS.down.base} x2="0" y2={LOTUS.down.tip} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#6e1b44" /><Stop offset="1" stopColor="#c44b78" /></LinearGradient>
      </Defs>
      <Path d={LOTUS.back.d} fill="url(#sage-back)" stroke="#ffd0dc" strokeOpacity={0.55} strokeWidth={1} />
      <Path d={LOTUS.top} fill="#4a2468" stroke="#ffcf6b" strokeOpacity={0.45} strokeWidth={1} />
      <Path d={BODY} fill="url(#sage-body)" />
      <Path d={`${OUTLINE} ${GAPS}`} {...line} strokeWidth={2} strokeOpacity={0.85} />
      <Path d={TINY} {...line} strokeWidth={0.8} strokeOpacity={0.4} />
      <Path d={FINE} {...line} strokeWidth={1.2} strokeOpacity={0.55} />
      <Path d={BOLD} {...line} strokeWidth={1.7} strokeOpacity={0.85} />
      <Circle cx={URNA.x} cy={URNA.y} r={URNA.r} fill="#ffe9a8" />
      <Path d={LOTUS.stamens} fill="#ffe9a8" fillOpacity={0.85} />
      <Path d={LOTUS.down.d} fill="url(#sage-down)" stroke="#ffd0dc" strokeOpacity={0.5} strokeWidth={0.9} />
      <Path d={LOTUS.up2.d} fill="url(#sage-up2)" stroke="#ffe3ec" strokeOpacity={0.6} strokeWidth={1} />
      <Path d={LOTUS.up.d} fill="url(#sage-up)" stroke="#ffffff" strokeOpacity={0.8} strokeWidth={1} />
      <Path d={LOTUS.pearls} fill="#fff3c0" />
    </Svg>
  );
}
