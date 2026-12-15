import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { ASPHALT, EDGE, LIT, ROAD_W, type RoadArtProps } from './road-art';

/** The sky strip and the road on it, drawn still. The phone app draws the same scene with Skia and moves it. */
export function RoadArt({ width, height, all, done, scene, line }: RoadArtProps) {
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          {scene.sky.map((s) => <Stop key={s.offset} offset={s.offset} stopColor={s.color} />)}
        </LinearGradient>
      </Defs>
      <Rect x={5} y={1} width={width - 10} height={height - 2} rx={(width - 10) / 2} fill="url(#sky)" stroke={line} strokeWidth={1.5} />
      {scene.sun ? <><Circle cx={scene.sun.x} cy={scene.sun.y} r={scene.sun.r + 6} fill="#fff3b0" opacity={0.45} /><Circle cx={scene.sun.x} cy={scene.sun.y} r={scene.sun.r} fill="#fff3b0" /></> : null}
      {scene.clouds.map((c, i) => (
        <Ellipse key={i} cx={c.x + c.w / 2} cy={c.y} rx={c.w / 2} ry={6} fill="#ffffff" opacity={0.75} />
      ))}
      {scene.stars.map((s, i) => <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff8dc" opacity={0.9} />)}
      {scene.moon ? <><Circle cx={scene.moon.x} cy={scene.moon.y} r={scene.moon.r} fill="#fff8dc" /><Circle cx={scene.moon.x + 4} cy={scene.moon.y - 3} r={scene.moon.r - 1} fill="#141833" /></> : null}
      <Path d={all} stroke="#17140f" strokeOpacity={0.28} strokeWidth={ROAD_W + 10} strokeLinecap="round" fill="none" />
      <Path d={all} stroke={EDGE} strokeWidth={ROAD_W + 5} strokeLinecap="round" fill="none" />
      <Path d={all} stroke={ASPHALT} strokeWidth={ROAD_W} strokeLinecap="round" fill="none" />
      <Path d={done} stroke={LIT} strokeWidth={ROAD_W} strokeLinecap="round" fill="none" />
      <Path d={done} stroke="#ff5c39" strokeOpacity={0.55} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d={all} stroke={EDGE} strokeOpacity={0.75} strokeWidth={2} strokeDasharray="3 9" strokeLinecap="round" fill="none" />
    </Svg>
  );
}
