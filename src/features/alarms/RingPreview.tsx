import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Mascot } from '@/features/flame/Mascot';
import type { Mood } from '@/features/flame/mood';
import type { Min } from '@/lib/time';
import { T } from '@/ui';

/** The same skies the ring screen on the phone draws (SkyView.kt). */
function skyAt(hour: number) {
  if (hour >= 5 && hour <= 7) return { top: '#2A2357', mid: '#B9486F', low: '#FFA45C', hill: '#1E1A3C', orb: '#FFE08A', text: '#FBF8F1', stars: true };
  if (hour >= 8 && hour <= 15) return { top: '#4FA3EE', mid: '#A5D6FA', low: '#FFF1C9', hill: '#5FBF8A', orb: '#FFD447', text: '#17140F', stars: false };
  if (hour >= 16 && hour <= 19) return { top: '#3A2160', mid: '#CF4A58', low: '#FFB04A', hill: '#27183F', orb: '#FFCF6B', text: '#FBF8F1', stars: false };
  return { top: '#070B22', mid: '#1B1E4A', low: '#4A2F6B', hill: '#0A0D22', orb: '#FBF3D9', text: '#FBF8F1', stars: true };
}

const STARS = [[8, 12], [18, 30], [31, 9], [44, 22], [57, 12], [66, 34], [25, 46], [90, 44], [50, 40]] as const;

/** A small ring screen: the sky at that hour, the time, the flame and the line it will say. */
export function RingPreview({ timeMin, time, title, line, note, mood = 'blazing' }: { timeMin: Min; time: string; title: string; line: string; note?: string; mood?: Mood }) {
  const sky = skyAt(Math.floor(timeMin / 60));
  return (
    <View style={{ borderRadius: 28, overflow: 'hidden', borderWidth: 1.5, borderColor: '#17140f' }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs><LinearGradient id={`sky${sky.top.slice(1)}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={sky.top} /><Stop offset="0.58" stopColor={sky.mid} /><Stop offset="1" stopColor={sky.low} /></LinearGradient></Defs>
          <Rect x="0" y="0" width="100" height="100" fill={`url(#sky${sky.top.slice(1)})`} />
          <Path d="M0 82Q25 72 50 82T100 80V100H0Z" fill={sky.hill} opacity={0.5} />
          <Path d="M0 90Q30 98 60 89T100 91V100H0Z" fill={sky.hill} />
        </Svg>
      </View>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 120 }} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 100 60" preserveAspectRatio="xMidYMin slice">
          {sky.stars ? STARS.map(([x, y]) => <Circle key={`${x}`} cx={x} cy={y * 0.6} r={0.5} fill="#fffae6" />) : null}
          <Circle cx={84} cy={16} r={10} fill={sky.orb} opacity={0.18} />
          <Circle cx={84} cy={16} r={6.5} fill={sky.orb} />
        </Svg>
      </View>
      <View style={{ padding: 20, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {note ? <T size={14} lh={19} color={sky.text}>{note}</T> : null}
            <T size={42} lh={48} w={800} title em={-0.03} color={sky.text}>{time}</T>
            <T size={19} lh={24} w={700} title color={sky.text}>{title}</T>
          </View>
          <Mascot mood={mood} size={92} style={{ marginTop: 30 }} />
        </View>
        <View style={{ backgroundColor: '#fbf8f1', borderRadius: 18, borderWidth: 1.5, borderColor: '#17140f', paddingVertical: 12, paddingHorizontal: 16 }}>
          <T size={17} lh={23} w={700} title color="#17140f" center>{line}</T>
        </View>
      </View>
    </View>
  );
}
