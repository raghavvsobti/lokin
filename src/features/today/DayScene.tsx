import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';
import { skyAt } from '@/features/habits/road-art';

import { arcPoint, type SkyBody } from './sky';

const STARS = [[0.06, 0.22], [0.17, 0.5], [0.27, 0.14], [0.39, 0.4], [0.5, 0.12], [0.61, 0.34], [0.72, 0.16], [0.83, 0.44], [0.93, 0.2], [0.45, 0.6], [0.12, 0.72]] as const;
const CLOUDS = [[0.14, 0.42, 46], [0.6, 0.3, 58], [0.82, 0.58, 38]] as const;
const BODY = 13;

/**
 * The picture at the top of Today's day card: the sky as it is right now, with the sun or moon where
 * it stands on its arc, stars by night, clouds by day, and two hills. The front hill is the card's own
 * colour, so the picture melts into the card. Plain SVG, the same on the phone and the web.
 */
type SceneProps = SkyBody & { nowMin: number; width: number; height: number; /** The card colour under the picture. */ ground: string };

/** The sky strip on the day card. Professional themes leave it out: the card is a plain block. */
export function DayScene(p: SceneProps) {
  const { pro } = useTheme();
  return pro ? <View style={{ height: 18 }} /> : <Scene {...p} />;
}

function Scene({ body, t, nowMin, width, height, ground }: SceneProps) {
  // The card tells us its real width once it is laid out, so the picture reaches both edges.
  const [seen, setSeen] = useState(0);
  const w = Math.max(120, seen || width);
  const h = height;
  const top = skyAt(nowMin - 30);
  const low = skyAt(nowMin + 30);
  const sun = body === 'sun';
  // Night is when the sky is dark enough for stars.
  const dark = lumOf(skyAt(nowMin)) < 0.45;
  const pad = 30;
  const at = arcPoint(t, w - pad * 2, h * 0.5);
  const x = at.x + pad;
  const y = at.y + 16;
  const back = `M0 ${h * 0.74} C ${w * 0.2} ${h * 0.5}, ${w * 0.36} ${h * 0.56}, ${w * 0.52} ${h * 0.72} S ${w * 0.84} ${h * 0.6}, ${w} ${h * 0.7} V ${h} H 0 Z`;
  const front = `M0 ${h * 0.9} C ${w * 0.18} ${h * 0.7}, ${w * 0.4} ${h * 0.78}, ${w * 0.58} ${h * 0.9} S ${w * 0.88} ${h * 0.78}, ${w} ${h * 0.86} V ${h + 1} H 0 Z`;
  return (
    <View testID="sky-arc" accessible accessibilityRole="image" accessibilityLabel={sun ? 'Sun on its way across the sky' : 'Moon on its way across the sky'} onLayout={(e) => { const lw = Math.round(e.nativeEvent.layout.width); if (lw > 0 && Math.abs(lw - seen) > 1) setSeen(lw); }} style={{ width: '100%', height: h, overflow: 'hidden' }}>
      <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <Defs>
          <LinearGradient id="dayscene" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={low} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill="url(#dayscene)" />
        {dark ? STARS.map(([sx, sy], i) => <Circle key={i} cx={sx * w} cy={sy * h} r={i % 3 === 0 ? 1.8 : 1.2} fill="#fff8dc" opacity={i % 2 ? 0.9 : 0.6} />) : null}
        {/* The path the sun or moon travels. */}
        {Array.from({ length: 15 }, (_, i) => {
          const p = arcPoint(i / 14, w - pad * 2, h * 0.5);
          return <Circle key={i} cx={p.x + pad} cy={p.y + 16} r={1.4} fill={dark ? '#fbf8f1' : '#17140f'} opacity={0.28} />;
        })}
        <Circle cx={x} cy={y} r={BODY + 12} fill={sun ? '#fff3b0' : '#fff8dc'} opacity={0.18} />
        <Circle cx={x} cy={y} r={BODY + 6} fill={sun ? '#fff3b0' : '#fff8dc'} opacity={0.3} />
        <Circle cx={x} cy={y} r={BODY} fill={sun ? '#fff6c9' : '#fff8dc'} stroke="#17140f" strokeWidth={2} />
        {sun ? null : <Circle cx={x + 6} cy={y - 4} r={BODY - 3} fill={skyAt(nowMin - 10)} />}
        {dark ? null : CLOUDS.map(([cx, cy, cw], i) => (
          <Path key={i} d={cloud(cx * w, cy * h, cw)} fill="#ffffff" opacity={0.75} />
        ))}
        <Path d={back} fill="#17140f" opacity={dark ? 0.45 : 0.16} />
        <Path d={front} fill={ground} />
      </Svg>
    </View>
  );
}

/** A small flat-bottomed cloud, w wide, with its left end at x. */
function cloud(x: number, y: number, w: number): string {
  const r = w / 5;
  return `M${x} ${y} a${r} ${r} 0 0 1 ${r * 1.4} ${-r * 0.9} a${r * 1.3} ${r * 1.3} 0 0 1 ${r * 2.3} ${-r * 0.2} a${r} ${r} 0 0 1 ${r * 1.3} ${r * 1.1} Z`;
}

function lumOf(hex: string): number {
  const p = (i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return 0.2126 * p(0) + 0.7152 * p(1) + 0.0722 * p(2);
}
