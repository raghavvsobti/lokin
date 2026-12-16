import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';
import { Icon, T } from '@/ui';

import { type Recovery, type RecoveryTip } from './recovery';

const CREAM = '#fbf8f1';
const SOFT = 'rgba(251,248,241,0.7)';
const INK = '#17140f';
const TONE = { Low: '#ff8fa8', Fair: '#ffd447', Good: '#8fe0b0', Charged: '#5ff2c0' } as const;
/** Where each level ends on the dial. */
const BANDS: readonly [number, number, string][] = [[0, 55, TONE.Low], [55, 70, TONE.Fair], [70, 85, TONE.Good], [85, 100, TONE.Charged]];
const STARS = [[0.08, 0.16], [0.22, 0.08], [0.9, 0.12], [0.8, 0.3], [0.05, 0.42], [0.95, 0.5], [0.3, 0.26], [0.68, 0.1]] as const;

const TIP: Record<RecoveryTip['kind'], { title: string; d: string; tone: string }> = {
  move: { title: 'Move', tone: '#92c7ff', d: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.500 9.500v5M6.500 12h11"/>' },
  go: { title: 'Today', tone: '#8fe0b0', d: '<path d="M13 2 5 13h6l-1 9 8-11h-6z"/>' },
  nap: { title: 'Nap', tone: '#f6a9bd', d: '<path d="M4 7h6l-6 7h6M14 4h5l-5 6h5"/><path d="M12 19h7"/>' },
  coffee: { title: 'Coffee', tone: '#f0c892', d: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h1.500a2.500 2.500 0 0 1 0 5H16M8 3v3M12 3v3"/>' },
  bed: { title: 'Tonight', tone: '#b9b4ff', d: '<path d="M20 14.5A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/>' },
  steady: { title: 'Rhythm', tone: '#ffd447', d: '<path d="M3 12h3l2-6 4 12 3-9 2 3h4"/>' },
};

const W = 260;
const R = 104;
const CX = W / 2;
const CY = 122;
const SW = 16;
const pt = (score: number) => { const a = Math.PI * (1 - score / 100); return { x: CX + R * Math.cos(a), y: CY - R * Math.sin(a) }; };
const arc = (from: number, to: number) => { const a = pt(from); const b = pt(to); return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${R} ${R} 0 0 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`; };
const hm = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

/** Recovery at the top of Recharge: a night-sky card with a dial, the three numbers behind it, and what to do. */
export function RecoveryCard({ r, clock }: { r: Recovery; /** Formats a minute of the day. */ clock: (min: number) => string }) {
  const { c, dark } = useTheme();
  const tone = TONE[r.level];
  const knob = pt(Math.max(2, Math.min(98, r.score)));
  return (
    <View style={{ gap: 10 }}>
      <View style={{ borderRadius: 28, borderWidth: 2, borderColor: dark ? 'rgba(246,240,228,0.28)' : INK, overflow: 'hidden', boxShadow: `4px 4px 0px ${dark ? 'rgba(0,0,0,0.6)' : INK}`, backgroundColor: '#141833' }}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="recovery" x1="0" y1="0" x2="0.4" y2="1">
                <Stop offset="0" stopColor="#141833" />
                <Stop offset="0.7" stopColor="#2a2454" />
                <Stop offset="1" stopColor="#3d2a5c" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#recovery)" />
          </Svg>
          {STARS.map(([x, y], i) => <View key={i} style={{ position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%`, width: i % 3 ? 3 : 4, height: i % 3 ? 3 : 4, borderRadius: 2, backgroundColor: '#fff8dc', opacity: i % 2 ? 0.8 : 0.5 }} />)}
        </View>
        <View accessible accessibilityLabel={`Recovery ${r.score} of 100. ${r.level}. ${r.line}`} style={{ paddingTop: 18, paddingHorizontal: 16, alignItems: 'center' }}>
          <T size={14} lh={18} w={700} color={SOFT} em={0.06}>RECOVERY</T>
          <View style={{ width: W, height: CY + 14, marginTop: 6 }}>
            <Svg width={W} height={CY + 14} viewBox={`0 0 ${W} ${CY + 14}`}>
              {BANDS.map(([from, to, col]) => <Path key={from} d={arc(from + 0.8, to - 0.8)} stroke={col} strokeWidth={SW} strokeLinecap="butt" fill="none" opacity={0.22} />)}
              <Path d={arc(0.8, Math.max(2, r.score))} stroke={tone} strokeWidth={SW} strokeLinecap="round" fill="none" />
              <Circle cx={knob.x} cy={knob.y} r={SW / 2 + 5} fill={tone} opacity={0.3} />
              <Circle cx={knob.x} cy={knob.y} r={SW / 2 + 1} fill={CREAM} stroke={INK} strokeWidth={2.500} />
            </Svg>
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 2, alignItems: 'center' }}>
              <T size={62} lh={64} w={800} title em={-0.03} color={CREAM}>{String(r.score)}</T>
            </View>
          </View>
          <View style={{ paddingHorizontal: 16, paddingVertical: 5, borderRadius: 16, backgroundColor: tone, marginTop: 2 }}><T size={15} lh={20} w={800} color={INK}>{r.level}</T></View>
        </View>
        <View style={{ flexDirection: 'row', margin: 14, marginTop: 16, borderRadius: 18, backgroundColor: 'rgba(251,248,241,0.1)', borderWidth: 1, borderColor: 'rgba(251,248,241,0.16)' }}>
          {([['Sleep debt', r.debt >= 15 ? hm(r.debt) : 'None'], ['Aim tonight', hm(r.tonight)], r.bedBy !== null ? ['In bed by', clock(r.bedBy)] : ['Nights logged', `${r.nights} of 7`]] as const).map(([label, value], i) => (
            <View key={label} style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', borderLeftWidth: i ? 1 : 0, borderLeftColor: 'rgba(251,248,241,0.16)' }}>
              <T size={17} lh={22} w={800} title color={CREAM}>{value}</T>
              <T size={12} lh={16} w={600} color={SOFT}>{label}</T>
            </View>
          ))}
        </View>
      </View>
      {r.tips.map((t) => {
        const look = TIP[t.kind];
        return (
          <View key={t.kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: look.tone, borderWidth: 2, borderColor: INK, alignItems: 'center', justifyContent: 'center' }}>
              <Icon d={look.d} size={22} color={INK} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T size={13} lh={17} w={700} color="sub">{look.title}</T>
              <T size={15} lh={21} w={600}>{t.text}</T>
            </View>
          </View>
        );
      })}
    </View>
  );
}
