import { View } from 'react-native';

import { HERO } from '@/theme';
import { Hero, T } from '@/ui';

import { type Recovery, type RecoveryLevel, type RecoveryTip } from './recovery';

const LEVELS: readonly RecoveryLevel[] = ['Low', 'Fair', 'Good', 'Charged'];
const INK = '#17140f';
const MARK: Record<RecoveryTip['kind'], string> = { move: 'Move', nap: 'Nap', coffee: 'Coffee', bed: 'Tonight', steady: 'Rhythm', go: 'Today' };

/** Recovery at the top of Recharge: the score, where it sits, and what to do about it. */
export function RecoveryCard({ r }: { r: Recovery }) {
  const bg = r.level === 'Low' ? HERO.rose : r.level === 'Fair' ? HERO.butter : HERO.mint;
  const at = LEVELS.indexOf(r.level);
  return (
    <Hero bg={bg} pad={18}>
      <View accessible accessibilityLabel={`Recovery ${r.score} of 100. ${r.level}. ${r.line}`} style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: 12 }}>
          <View>
            <T size={14} lh={18} w={700} color="sub">Recovery</T>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <T size={56} lh={58} w={800} title em={-0.03}>{String(r.score)}</T>
              <T size={16} lh={20} w={600} color="sub">of 100</T>
            </View>
          </View>
          <View style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: INK, marginBottom: 8 }}><T size={15} lh={20} w={800} color="#fbf8f1">{r.level}</T></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 5 }}>
          {LEVELS.map((l, i) => (
            <View key={l} style={{ flex: 1, height: 10, borderRadius: 5, borderWidth: 2, borderColor: INK, backgroundColor: i <= at ? INK : 'rgba(23,20,15,0.12)' }} />
          ))}
        </View>
        <T size={15} lh={21} w={600}>{r.line}</T>
      </View>
      <View style={{ marginTop: 14, gap: 8 }}>
        {r.tips.map((t) => (
          <View key={t.kind} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 16, backgroundColor: 'rgba(251,248,241,0.6)', borderWidth: 1.5, borderColor: 'rgba(23,20,15,0.18)' }}>
            <View style={{ minWidth: 68, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: INK, alignItems: 'center' }}><T size={12} lh={16} w={800} color="#fbf8f1">{MARK[t.kind]}</T></View>
            <T size={15} lh={21} w={600} style={{ flex: 1 }}>{t.text}</T>
          </View>
        ))}
      </View>
    </Hero>
  );
}
