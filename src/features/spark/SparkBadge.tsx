import { View } from 'react-native';

import { count } from '@/lib/format';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { HERO, ON_HERO, useTheme } from '@/theme';
import { Icon, Press, T } from '@/ui';

import { tierLabel } from './levels';

const BOLT = '<path d="M13 2 5 13h6l-1 9 8-11h-6z" fill="currentColor"/>';

/**
 * A small pill in the sub line of Today's header: the level and the Spark in hand. It opens the Spark screen.
 */
export function SparkBadge({ wide = false }: { /** A full-width strip with the level bar, for Today's day card. */ wide?: boolean } = {}) {
  const { dark } = useTheme();
  const s = useStat('spark.summary');
  // Quiet mode hides the badge.
  if (!s || s.quiet) return null;
  if (wide) {
    const left = Math.max(0, s.level.need - s.level.into);
    return (
      <Press onPress={() => go('Spark')} accessibilityRole="button" accessibilityLabel={`Spark. Level ${s.level.level}. ${count(s.balance)} Spark.`} to={0.98}
        style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 18, backgroundColor: ON_HERO }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: HERO.butter, alignItems: 'center', justifyContent: 'center' }}>
          <Icon d={BOLT.replace('currentColor', ON_HERO)} size={18} color={ON_HERO} sw={1.5} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 8 }}>
            <T size={16} lh={20} w={700} title color="#fbf8f1">{`${count(s.balance)} Spark`}</T>
            <T size={13} lh={18} w={600} color="rgba(251,248,241,0.72)">{`${tierLabel(s.level.level)}, ${count(left)} to go`}</T>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(251,248,241,0.2)', overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(4, s.level.pct)}%`, height: '100%', borderRadius: 3, backgroundColor: HERO.butter }} />
          </View>
        </View>
        <Icon name="go" size={18} color="rgba(251,248,241,0.72)" />
      </Press>
    );
  }
  return (
    <Press onPress={() => go('Spark')} accessibilityRole="button" accessibilityLabel={`Spark. Level ${s.level.level}. ${count(s.balance)} Spark.`} to={0.95}
      style={{ minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 22, backgroundColor: HERO.butter, borderWidth: 1.5, borderColor: dark ? 'rgba(246,240,228,0.25)' : '#17140f' }}>
      <T size={14} lh={18} w={700} color={ON_HERO}>{`Lv ${s.level.level}`}</T>
      <View style={{ width: 1.5, height: 16, backgroundColor: ON_HERO, opacity: 0.35 }} />
      <Icon d={BOLT.replace('currentColor', ON_HERO)} size={14} color={ON_HERO} sw={1.5} />
      <T size={14} lh={18} w={700} color={ON_HERO}>{count(s.balance)}</T>
    </Press>
  );
}
